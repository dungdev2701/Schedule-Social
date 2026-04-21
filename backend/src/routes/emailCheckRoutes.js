const express = require("express");
const router = express.Router();
const { checkSingle, checkBatch } = require("../controllers/emailCheckController");

// Check 1 request
router.get("/request/:requestId", checkSingle);

// Check nhiều request
router.post("/batch", checkBatch);

module.exports = router;
