import { config } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { connect } from "node:net";

// True when something answers on the Redis host and port (a quick TCP check, no auth).
function redisAnswers(url, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let target;
    try { target = new URL(url); } catch { return resolve(false); }
    const socket = connect({ host: target.hostname, port: Number(target.port) || 6379 });
    const done = (answered) => { socket.destroy(); resolve(answered); };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

async function startServer() {
  if (config.authEnabled) {
    await connectDatabase();
    console.log("MongoDB connected. Authentication is enabled.");
    const { dropNotificationExpiry } = await import("./models/notification.model.js");
    await dropNotificationExpiry();
  } else {
    console.log("Authentication is disabled. Configure credentials and set AUTH_ENABLED=true to enable it.");
  }

  // Redis is optional in local development: when REDIS_URL is set but nothing is running there (Docker
  // stopped), carry on without it instead of failing. Production still requires it.
  if (config.redisUrl && process.env.NODE_ENV !== "production" && !(await redisAnswers(config.redisUrl))) {
    console.warn("Redis is not running at REDIS_URL; continuing without it (local development only).");
    config.redisUrl = "";
  }

  const { redisEnabled, waitForRedis } = await import("./lib/redis.js");
  if (redisEnabled) {
    await waitForRedis();
    console.log("Redis connected. Scheduled jobs and emails run in the worker (backend/worker.js).");
  } else {
    // No Redis (local development): scheduled jobs run here on timers.
    const { runTasksInProcess } = await import("./lib/background-tasks.js");
    await runTasksInProcess();
  }

  const { default: app } = await import("./app.js");

  // One HTTP server for the API and Socket.IO (live notifications and cart sync at /api/socket.io).
  const { createServer } = await import("node:http");
  const { initRealtime } = await import("./lib/realtime.js");
  const httpServer = createServer(app);
  initRealtime(httpServer);
  httpServer.listen(config.port, () => {
    console.log(`IP Dokan API listening on http://localhost:${config.port} (Socket.IO at /api/socket.io)`);
  });
}

startServer().catch((error) => {
  console.error("Could not start API:", error.message);
  process.exit(1);
});
