const imapSimple = require("imap-simple");
const EntityRequest = require("../models/EntityRequest");

const checkEmailIMAP = async (email, appPassword) => {
  const config = {
    imap: {
      user: email,
      password: appPassword,
      host: "imap.gmail.com",
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false },
      authTimeout: 10000,
    },
  };

  try {
    const connection = await imapSimple.connect(config);
    await connection.end();
    return { email, status: "alive" };
  } catch (error) {
    return { email, status: "dead", error: error.message };
  }
};

// Check một email
const checkSingle = async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await EntityRequest.findByPk(requestId, {
      attributes: ["id", "entity_email", "app_password"],
    });

    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    if (!request.entity_email || !request.app_password) {
      return res.json({
        success: true,
        data: { requestId, email: request.entity_email, status: "no_credentials" },
      });
    }

    const result = await checkEmailIMAP(request.entity_email, request.app_password);
    res.json({
      success: true,
      data: { requestId, ...result },
    });
  } catch (error) {
    console.error("Error checking email:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// Check nhiều email (batch)
const checkBatch = async (req, res) => {
  try {
    const { requestIds } = req.body;

    if (!requestIds || !Array.isArray(requestIds) || requestIds.length === 0) {
      return res.status(400).json({ success: false, message: "requestIds array is required" });
    }

    const requests = await EntityRequest.findAll({
      where: { id: requestIds },
      attributes: ["id", "entity_email", "app_password"],
    });

    const results = [];

    // Check tuần tự để tránh bị rate limit
    for (const request of requests) {
      if (!request.entity_email || !request.app_password) {
        results.push({ requestId: request.id, email: request.entity_email, status: "no_credentials" });
        continue;
      }

      const result = await checkEmailIMAP(request.entity_email, request.app_password);
      results.push({ requestId: request.id, ...result });
    }

    const alive = results.filter((r) => r.status === "alive").length;
    const dead = results.filter((r) => r.status === "dead").length;
    const noCredentials = results.filter((r) => r.status === "no_credentials").length;

    res.json({
      success: true,
      data: results,
      summary: { total: results.length, alive, dead, noCredentials },
    });
  } catch (error) {
    console.error("Error checking emails:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = { checkSingle, checkBatch };
