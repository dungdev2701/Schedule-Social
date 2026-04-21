const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/scheduleController");

router.post("/", ctrl.create);
router.get("/", ctrl.list);
router.get("/logs", ctrl.allLogs);
router.get("/:id", ctrl.getById);
router.put("/:id", ctrl.update);
router.delete("/:id", ctrl.remove);
router.patch("/:id/toggle", ctrl.toggle);
router.post("/:id/duplicate", ctrl.duplicate);
router.get("/:id/logs", ctrl.logs);

module.exports = router;
