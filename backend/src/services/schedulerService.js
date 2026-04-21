const cron = require("node-cron");
const fs = require("fs");
const path = require("path");
const { v7: uuidv7 } = require("uuid");
const { createRequestForGroup } = require("../controllers/socialRequestController");

const DATA_DIR = path.join(__dirname, "../../data");
const SCHEDULES_FILE = path.join(DATA_DIR, "schedules.json");
const LOGS_FILE = path.join(DATA_DIR, "schedule-logs.json");

// In-memory cron jobs
const activeJobs = new Map(); // key: `${scheduleId}_${timeSlot}`, value: cron task

// ===== File helpers =====

const ensureDataDir = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
};

const readSchedules = () => {
  ensureDataDir();
  if (!fs.existsSync(SCHEDULES_FILE)) return [];
  const data = fs.readFileSync(SCHEDULES_FILE, "utf8");
  return JSON.parse(data);
};

const writeSchedules = (schedules) => {
  ensureDataDir();
  fs.writeFileSync(SCHEDULES_FILE, JSON.stringify(schedules, null, 2));
};

const readLogs = () => {
  ensureDataDir();
  if (!fs.existsSync(LOGS_FILE)) return [];
  const data = fs.readFileSync(LOGS_FILE, "utf8");
  return JSON.parse(data);
};

const writeLogs = (logs) => {
  ensureDataDir();
  fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2));
};

const addLog = (log) => {
  const logs = readLogs();
  logs.unshift(log); // Mới nhất ở đầu
  // Giữ tối đa 5000 logs
  if (logs.length > 5000) logs.length = 5000;
  writeLogs(logs);
};

// ===== Scheduler logic =====

const executeSchedule = async (scheduleId, timeSlot) => {
  const schedules = readSchedules();
  const schedule = schedules.find((s) => s.id === scheduleId && s.isActive && !s.deletedAt);

  if (!schedule) {
    console.log(`Schedule ${scheduleId} not found or inactive, skipping.`);
    return;
  }

  console.log(`[Scheduler] Executing schedule "${schedule.name}" at ${timeSlot}`);

  for (const groupId of schedule.socialGroupIds) {
    try {
      const result = await createRequestForGroup(groupId);

      addLog({
        id: uuidv7(),
        scheduleId,
        scheduleName: schedule.name,
        socialGroupId: groupId,
        socialRequestId: result.data?.id || null,
        requestName: result.data?.name || null,
        status: result.success ? "success" : "failed",
        errorMessage: result.success ? null : result.message,
        timeSlot,
        triggeredAt: new Date().toISOString(),
      });

      console.log(
        `[Scheduler] Group ${groupId}: ${result.success ? "OK" : "FAIL"} - ${result.data?.name || result.message}`
      );
    } catch (error) {
      addLog({
        id: uuidv7(),
        scheduleId,
        scheduleName: schedule.name,
        socialGroupId: groupId,
        socialRequestId: null,
        requestName: null,
        status: "failed",
        errorMessage: error.message,
        timeSlot,
        triggeredAt: new Date().toISOString(),
      });
      console.error(`[Scheduler] Group ${groupId} error:`, error.message);
    }
  }
};

const registerSchedule = (schedule) => {
  if (!schedule.isActive || schedule.deletedAt) return;

  for (const timeSlot of schedule.timeSlots) {
    const [hour, minute] = timeSlot.split(":");
    const cronExpression = `${parseInt(minute)} ${parseInt(hour)} * * *`;
    const jobKey = `${schedule.id}_${timeSlot}`;

    // Nếu job đã tồn tại, stop trước
    if (activeJobs.has(jobKey)) {
      activeJobs.get(jobKey).stop();
    }

    const task = cron.schedule(cronExpression, () => {
      executeSchedule(schedule.id, timeSlot);
    }, {
      timezone: schedule.timezone || "Asia/Ho_Chi_Minh",
    });

    activeJobs.set(jobKey, task);
    console.log(`[Scheduler] Registered job: "${schedule.name}" at ${timeSlot} (${cronExpression})`);
  }
};

const unregisterSchedule = (scheduleId) => {
  for (const [key, task] of activeJobs) {
    if (key.startsWith(`${scheduleId}_`)) {
      task.stop();
      activeJobs.delete(key);
    }
  }
};

const refreshSchedule = (scheduleId) => {
  unregisterSchedule(scheduleId);
  const schedules = readSchedules();
  const schedule = schedules.find((s) => s.id === scheduleId);
  if (schedule) {
    registerSchedule(schedule);
  }
};

// Khởi tạo tất cả schedule từ file khi server start
const initScheduler = () => {
  const schedules = readSchedules();
  let count = 0;

  for (const schedule of schedules) {
    if (schedule.isActive && !schedule.deletedAt) {
      registerSchedule(schedule);
      count++;
    }
  }

  console.log(`[Scheduler] Initialized ${count} active schedule(s), ${activeJobs.size} cron job(s).`);
};

// ===== CRUD =====

const createSchedule = (data) => {
  const schedules = readSchedules();

  const schedule = {
    id: uuidv7(),
    userId: data.userId,
    name: data.name || "Unnamed Schedule",
    socialGroupIds: data.socialGroupIds,
    timeSlots: data.timeSlots,
    timezone: data.timezone || "Asia/Ho_Chi_Minh",
    isActive: true,
    deletedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  schedules.push(schedule);
  writeSchedules(schedules);
  registerSchedule(schedule);

  return schedule;
};

const getNextRun = (timeSlots, timezone) => {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const currentTime = formatter.format(now);

  const sorted = [...timeSlots].sort();
  // Tìm mốc giờ tiếp theo trong ngày
  const next = sorted.find((slot) => slot > currentTime);
  if (next) return { time: next, isToday: true };
  // Nếu không còn mốc nào hôm nay, lấy mốc đầu tiên ngày mai
  return { time: sorted[0], isToday: false };
};

const getLogsSummary = (scheduleId) => {
  const logs = readLogs();
  const filtered = logs.filter((l) => l.scheduleId === scheduleId);
  return {
    totalRuns: filtered.length,
    success: filtered.filter((l) => l.status === "success").length,
    failed: filtered.filter((l) => l.status === "failed").length,
    lastRun: filtered.length > 0 ? filtered[0].triggeredAt : null,
  };
};

const getSchedules = (userId) => {
  const schedules = readSchedules();
  return schedules
    .filter((s) => s.userId === userId && !s.deletedAt)
    .map((s) => ({
      ...s,
      nextRun: s.isActive ? getNextRun(s.timeSlots, s.timezone) : null,
      logsSummary: getLogsSummary(s.id),
    }));
};

const getScheduleById = (id) => {
  const schedules = readSchedules();
  return schedules.find((s) => s.id === id && !s.deletedAt) || null;
};

const updateSchedule = (id, data) => {
  const schedules = readSchedules();
  const index = schedules.findIndex((s) => s.id === id && !s.deletedAt);
  if (index === -1) return null;

  if (data.name !== undefined) schedules[index].name = data.name;
  if (data.socialGroupIds !== undefined) schedules[index].socialGroupIds = data.socialGroupIds;
  if (data.timeSlots !== undefined) schedules[index].timeSlots = data.timeSlots;
  if (data.timezone !== undefined) schedules[index].timezone = data.timezone;
  schedules[index].updatedAt = new Date().toISOString();

  writeSchedules(schedules);
  refreshSchedule(id);

  return schedules[index];
};

const deleteSchedule = (id) => {
  const schedules = readSchedules();
  const index = schedules.findIndex((s) => s.id === id && !s.deletedAt);
  if (index === -1) return false;

  schedules[index].deletedAt = new Date().toISOString();
  writeSchedules(schedules);
  unregisterSchedule(id);

  return true;
};

const toggleSchedule = (id) => {
  const schedules = readSchedules();
  const index = schedules.findIndex((s) => s.id === id && !s.deletedAt);
  if (index === -1) return null;

  schedules[index].isActive = !schedules[index].isActive;
  schedules[index].updatedAt = new Date().toISOString();

  writeSchedules(schedules);

  if (schedules[index].isActive) {
    registerSchedule(schedules[index]);
  } else {
    unregisterSchedule(id);
  }

  return schedules[index];
};

const duplicateSchedule = (id) => {
  const schedules = readSchedules();
  const source = schedules.find((s) => s.id === id && !s.deletedAt);
  if (!source) return null;

  const newSchedule = {
    ...source,
    id: uuidv7(),
    name: `${source.name} (copy)`,
    isActive: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  schedules.push(newSchedule);
  writeSchedules(schedules);
  return newSchedule;
};

const getLogs = (scheduleId, page = 1, limit = 20) => {
  const logs = readLogs();
  const filtered = scheduleId ? logs.filter((l) => l.scheduleId === scheduleId) : logs;
  const total = filtered.length;
  const start = (page - 1) * limit;
  const data = filtered.slice(start, start + limit);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

module.exports = {
  initScheduler,
  createSchedule,
  getSchedules,
  getScheduleById,
  updateSchedule,
  deleteSchedule,
  toggleSchedule,
  duplicateSchedule,
  getLogs,
};
