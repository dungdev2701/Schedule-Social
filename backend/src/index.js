const express = require("express");
const cors = require("cors");
const sequelize = require("./config/database");
const socialGroupRoutes = require("./routes/socialGroupRoutes");
const entityCheckRoutes = require("./routes/entityCheckRoutes");
const emailCheckRoutes = require("./routes/emailCheckRoutes");
const socialRequestRoutes = require("./routes/socialRequestRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const { initScheduler } = require("./services/schedulerService");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/social-groups", socialGroupRoutes);
app.use("/api/entity-check", entityCheckRoutes);
app.use("/api/email-check", emailCheckRoutes);
app.use("/api/social-requests", socialRequestRoutes);
app.use("/api/schedules", scheduleRoutes);

// Test DB connection & start server
sequelize
  .authenticate()
  .then(() => {
    console.log("Database connected successfully.");

    // Khởi tạo scheduler
    initScheduler();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Unable to connect to database:", err);
  });
