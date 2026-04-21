const { Op } = require("sequelize");
const { v7: uuidv7 } = require("uuid");
const EntityRequest = require("../models/EntityRequest");
const EntityLink = require("../models/EntityLink");

const OK_STATUSES = ["finish", "fail profiling", "fail connecting"];

const checkMissingLinks = async (req, res) => {
  try {
    const { userId } = req.params;
    const id_tool = req.query.id_tool || "Social";
    const minOk = parseInt(req.query.min_ok) || 0;
    const maxOk = parseInt(req.query.max_ok) || 35;

    const requests = await EntityRequest.findAll({
      where: { userId, id_tool },
      attributes: ["id", "fixed_sites", "status", "entity_email"],
    });

    if (requests.length === 0) {
      return res.json({ success: true, data: [], summary: { total: 0, filtered: 0 } });
    }

    const results = [];

    for (const request of requests) {
      const fixedSites = request.fixed_sites;
      if (!fixedSites) continue;

      const expectedSites = fixedSites
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);

      const links = await EntityLink.findAll({
        where: { entityRequestId: request.id },
        attributes: ["id", "site", "status"],
      });

      const okLinks = links.filter((l) => OK_STATUSES.includes(l.status));
      const okSites = okLinks.map((l) => l.site).filter(Boolean);

      // Tìm missing sites và phân loại: chưa tồn tại hay tồn tại nhưng status khác
      const missingSitesDetail = expectedSites
        .filter((site) => !okSites.includes(site))
        .map((site) => {
          const existingLink = links.find((l) => l.site === site);
          return {
            site,
            hasLink: !!existingLink,
            linkId: existingLink ? existingLink.id : null,
            currentStatus: existingLink ? existingLink.status : null,
          };
        });

      if (okLinks.length < maxOk && okLinks.length >= minOk) {
        results.push({
          requestId: request.id,
          requestEmail: request.entity_email,
          requestStatus: request.status,
          expectedCount: expectedSites.length,
          totalLinks: links.length,
          okCount: okLinks.length,
          missingSites: missingSitesDetail.map((m) => m.site),
          missingSitesDetail,
          okSites,
        });
      }
    }

    results.sort((a, b) => a.okCount - b.okCount);

    res.json({
      success: true,
      data: results,
      summary: {
        totalRequests: requests.length,
        filteredRequests: results.length,
        totalMissingSites: results.reduce((sum, r) => sum + r.missingSites.length, 0),
      },
    });
  } catch (error) {
    console.error("Error checking missing links:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// Update hoặc tạo mới entity_link cho missing sites
const fixMissingSites = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { sites, id_tool, email, status } = req.body;

    if (!sites || !Array.isArray(sites) || sites.length === 0) {
      return res.status(400).json({ success: false, message: "sites array is required" });
    }

    // Lấy thông tin request để lấy username, about
    const request = await EntityRequest.findByPk(requestId, {
      attributes: ["id", "username", "about"],
    });

    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    // Lấy password từ entity_link khác cùng request
    const existingLink = await EntityLink.findOne({
      where: { entityRequestId: requestId, password: { [Op.ne]: null } },
      attributes: ["password"],
    });
    const password = existingLink ? existingLink.password : null;

    const created = [];
    const updated = [];

    for (const site of sites) {
      // Kiểm tra entity_link đã tồn tại cho site này chưa
      const existing = await EntityLink.findOne({
        where: { entityRequestId: requestId, site },
      });

      if (existing) {
        // Update
        await existing.update({
          ...(id_tool && { id_tool }),
          ...(email && { email }),
          ...(status && { status }),
        });
        updated.push({ id: existing.id, site, action: "updated" });
      } else {
        // Tạo mới
        const newLink = await EntityLink.create({
          id: uuidv7(),
          entityRequestId: requestId,
          id_tool: id_tool || null,
          email: email || null,
          username: request.username || null,
          password: password || null,
          about: request.about || null,
          site,
          status: status || "new",
        });
        created.push({ id: newLink.id, site, action: "created" });
      }
    }

    res.json({
      success: true,
      data: { created, updated },
      summary: {
        totalCreated: created.length,
        totalUpdated: updated.length,
      },
    });
  } catch (error) {
    console.error("Error fixing missing sites:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = { checkMissingLinks, fixMissingSites };
