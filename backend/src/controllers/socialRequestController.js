const { v7: uuidv7 } = require("uuid");
const SocialRequest = require("../models/SocialRequest");

// Tạo name mới dựa trên các request đã có
const generateNewName = (existingNames) => {
  if (existingNames.length === 0) return null;

  const baseName = existingNames[0].replace(/_\d+$/, "");

  const suffixes = existingNames.map((n) => {
    const match = n.match(/_(\d+)$/);
    return match ? parseInt(match[1]) : 0;
  });

  const nextSuffix = Math.max(...suffixes) + 1;
  return `${baseName}_${nextSuffix}`;
};

// Hàm reusable: tạo request cho 1 group (không phụ thuộc req/res)
const createRequestForGroup = async (socialGroupId) => {
  const existingRequests = await SocialRequest.findAll({
    where: { socialGroupId },
    order: [["createdAt", "DESC"]],
  });

  if (existingRequests.length === 0) {
    return { success: false, message: `No existing request found for socialGroupId: ${socialGroupId}` };
  }

  const template = existingRequests[0];
  const existingNames = existingRequests.map((r) => r.name).filter(Boolean);
  const newName = generateNewName(existingNames) || `${template.name}_1`;

  const newRequest = await SocialRequest.create({
    id: uuidv7(),
    userId: template.userId,
    socialGroupId,
    id_tool: template.id_tool,
    data: template.data,
    name: newName,
    auction_price: template.auction_price,
    domains: template.domains,
    status: "pending",
  });

  return {
    success: true,
    data: {
      id: newRequest.id,
      name: newRequest.name,
      socialGroupId,
    },
  };
};

// API: Tạo 1 request từ group
const createFromGroup = async (req, res) => {
  try {
    const result = await createRequestForGroup(req.params.socialGroupId);
    if (!result.success) {
      return res.status(404).json(result);
    }
    res.json(result);
  } catch (error) {
    console.error("Error creating social request:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// API: Tạo request hàng loạt cho nhiều group
const createBatch = async (req, res) => {
  try {
    const { socialGroupIds } = req.body;

    if (!socialGroupIds || !Array.isArray(socialGroupIds) || socialGroupIds.length === 0) {
      return res.status(400).json({ success: false, message: "socialGroupIds array is required" });
    }

    const results = [];

    for (const socialGroupId of socialGroupIds) {
      try {
        const result = await createRequestForGroup(socialGroupId);
        results.push({
          socialGroupId,
          success: result.success,
          requestId: result.data?.id,
          name: result.data?.name,
          message: result.message,
        });
      } catch {
        results.push({ socialGroupId, success: false, message: "Internal error" });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.filter((r) => !r.success).length;

    res.json({
      success: true,
      data: results,
      summary: { total: results.length, success: successCount, fail: failCount },
    });
  } catch (error) {
    console.error("Error creating batch requests:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = { createFromGroup, createBatch, createRequestForGroup };
