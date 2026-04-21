const express = require("express");
const router = express.Router();
const { createFromGroup, createBatch } = require("../controllers/socialRequestController");

// POST /api/social-requests/create-from-group/:socialGroupId
router.post("/create-from-group/:socialGroupId", createFromGroup);

// POST /api/social-requests/create-batch
router.post("/create-batch", createBatch);

module.exports = router;
