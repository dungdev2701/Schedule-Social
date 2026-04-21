const express = require("express");
const router = express.Router();
const { checkMissingLinks, fixMissingSites } = require("../controllers/entityCheckController");

// GET /api/entity-check/user/:userId?id_tool=Social
router.get("/user/:userId", checkMissingLinks);

// POST /api/entity-check/fix/:requestId
router.post("/fix/:requestId", fixMissingSites);

module.exports = router;
