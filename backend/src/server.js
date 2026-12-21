const env = require("./config/env");
const app = require("./app");
const { connectDB, disconnectDB } = require("./config/db");

let server;

async function start() {
  await connectDB();
  server = app.listen(env.port, () => {
    console.log(`[API] Review Insight Generator backend listening on http://localhost:${env.port}`);
    console.log(`[API] Configured ML service URL: ${env.mlServiceUrl}`);
  });
}

async function shutdown(signal) {
  console.log(`\n[API] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start();
