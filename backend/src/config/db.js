const dns = require("dns");
const mongoose = require("mongoose");
const env = require("../config/env");

let connectionState = {
  configured: Boolean(env.mongodbUri),
  connected: false,
  lastError: null,
};

function configureSrvDnsFallback() {
  if (!env.mongodbUri.startsWith("mongodb+srv://")) return;
  const customServers = (process.env.DNS_SERVERS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (customServers.length > 0) {
    dns.setServers(customServers);
    return;
  }
  const current = dns.getServers();
  const onlyLoopback =
    current.length > 0 && current.every((addr) => addr === "127.0.0.1" || addr === "::1");
  if (onlyLoopback) {
    // Workaround for Windows/Node environments where c-ares defaults to loopback DNS
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }
}

async function connectDB() {
  connectionState.configured = Boolean(env.mongodbUri);

  if (!env.mongodbUri) {
    connectionState.connected = false;
    connectionState.lastError =
      "MONGODB_URI is not set in backend/.env. Add your MongoDB Atlas connection string to enable database features.";
    console.warn(`[DB] ${connectionState.lastError}`);
    return false;
  }

  try {
    configureSrvDnsFallback();
    mongoose.set("strictQuery", true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
      autoIndex: !env.publicDemo,
      autoCreate: !env.publicDemo,
    });
    connectionState.connected = true;
    connectionState.lastError = null;
    console.log(
      `[DB] Connected to MongoDB Atlas (db: ${mongoose.connection.name})`
    );
    return true;
  } catch (err) {
    connectionState.connected = false;
    connectionState.lastError = err.message;
    console.error(`[DB] Connection failed: ${err.message}`);
    return false;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  connectionState.connected = false;
}

function getDBStatus() {
  const readyState = mongoose.connection.readyState;
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return {
    configured: Boolean(env.mongodbUri),
    state: states[readyState] || "unknown",
    connected: readyState === 1,
    databaseName: readyState === 1 ? mongoose.connection.name : null,
    error: readyState === 1 ? null : connectionState.lastError,
  };
}

mongoose.connection.on("disconnected", () => {
  connectionState.connected = false;
});
mongoose.connection.on("connected", () => {
  connectionState.connected = true;
  connectionState.lastError = null;
});

module.exports = {
  connectDB,
  disconnectDB,
  getDBStatus,
};
