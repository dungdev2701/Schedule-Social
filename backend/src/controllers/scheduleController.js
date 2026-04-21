const scheduler = require("../services/schedulerService");

const create = (req, res) => {
  try {
    const { userId, name, socialGroupIds, timeSlots, timezone } = req.body;

    if (!userId || !socialGroupIds?.length || !timeSlots?.length) {
      return res.status(400).json({
        success: false,
        message: "userId, socialGroupIds, and timeSlots are required",
      });
    }

    // Validate timeSlots format HH:mm
    for (const slot of timeSlots) {
      if (!/^\d{2}:\d{2}$/.test(slot)) {
        return res.status(400).json({
          success: false,
          message: `Invalid time format: ${slot}. Expected HH:mm`,
        });
      }
    }

    const schedule = scheduler.createSchedule({
      userId,
      name,
      socialGroupIds,
      timeSlots,
      timezone,
    });

    res.json({ success: true, data: schedule });
  } catch (error) {
    console.error("Error creating schedule:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const list = (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ success: false, message: "userId is required" });
    }
    const schedules = scheduler.getSchedules(userId);
    res.json({ success: true, data: schedules });
  } catch (error) {
    console.error("Error listing schedules:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getById = (req, res) => {
  try {
    const schedule = scheduler.getScheduleById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.json({ success: true, data: schedule });
  } catch (error) {
    console.error("Error getting schedule:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const update = (req, res) => {
  try {
    const { name, socialGroupIds, timeSlots, timezone } = req.body;

    if (timeSlots) {
      for (const slot of timeSlots) {
        if (!/^\d{2}:\d{2}$/.test(slot)) {
          return res.status(400).json({
            success: false,
            message: `Invalid time format: ${slot}. Expected HH:mm`,
          });
        }
      }
    }

    const schedule = scheduler.updateSchedule(req.params.id, {
      name,
      socialGroupIds,
      timeSlots,
      timezone,
    });

    if (!schedule) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }

    res.json({ success: true, data: schedule });
  } catch (error) {
    console.error("Error updating schedule:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const remove = (req, res) => {
  try {
    const deleted = scheduler.deleteSchedule(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.json({ success: true, message: "Schedule deleted" });
  } catch (error) {
    console.error("Error deleting schedule:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const toggle = (req, res) => {
  try {
    const schedule = scheduler.toggleSchedule(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.json({ success: true, data: schedule });
  } catch (error) {
    console.error("Error toggling schedule:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const logs = (req, res) => {
  try {
    const { id } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const result = scheduler.getLogs(id, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error("Error getting logs:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const allLogs = (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const result = scheduler.getLogs(null, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error("Error getting logs:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const duplicate = (req, res) => {
  try {
    const schedule = scheduler.duplicateSchedule(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.json({ success: true, data: schedule });
  } catch (error) {
    console.error("Error duplicating schedule:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = { create, list, getById, update, remove, toggle, duplicate, logs, allLogs };
