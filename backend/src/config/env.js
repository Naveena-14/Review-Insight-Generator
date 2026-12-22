const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const backendRoot = path.resolve(__dirname, "../..");

function resolveFromBackend(value, fallbackRelative) {
  const target = value || fallbackRelative;
  return path.isAbsolute(target) ? target : path.resolve(backendRoot, target);
}

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  publicDemo: process.env.NODE_ENV === "production" || process.env.PUBLIC_DEMO_MODE === "true",
  mlServiceToken: process.env.ML_SERVICE_TOKEN || "",
  port: Number(process.env.PORT) || 5000,
  mongodbUri: (process.env.MONGODB_URI || "").trim(),
  mlServiceUrl: (process.env.ML_SERVICE_URL || "http://127.0.0.1:8000").replace(
    /\/+$/,
    ""
  ),
  mlServiceTimeoutMs: Number(process.env.ML_SERVICE_TIMEOUT_MS) || 20000,
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 500,
  datasetPath: resolveFromBackend(
    process.env.DATASET_PATH,
    "../data/demo_reviews.json"
  ),
  datasetReportPath: resolveFromBackend(
    process.env.DATASET_REPORT_PATH,
    "../data/dataset_report.json"
  ),
  modelMetricsPath: resolveFromBackend(
    process.env.MODEL_METRICS_PATH,
    "../data/metrics.json"
  ),
};

module.exports = env;
