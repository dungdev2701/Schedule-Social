const express = require("express");
const router = express.Router();
const { getByUserId } = require("../controllers/socialGroupController");

router.get("/user/:userId", getByUserId);

module.exports = router;
