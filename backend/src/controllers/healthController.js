const env = require("../config/env");
const { getDBStatus } = require("../config/db");
const { getMlHealth } = require("../services/mlClient");

async function healthCheck(_req, res) {
  const db = getDBStatus();
  const ml = await getMlHealth();
  const overall = db.connected ? "ok" : "degraded";

  res.status(200).json({
    success: true,
    status: overall,
    service: "review-insight-backend",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    publicDemo: env.publicDemo,
    database: env.publicDemo ? { connected: db.connected, configured: db.configured } : db,
    mlService: {
      reachable: ml.reachable,
      status: ml.status,
      modelLoaded: Boolean(ml.model_loaded),
      modelName: ml.model_name || null,
      device: ml.device || null,
      modelError: env.publicDemo ? null : ml.model_error || null,
      adProvider: ml.ad_generation_provider || null,
    },
  });
}

module.exports = { healthCheck };
