const env = require("../config/env");
const { getDBStatus } = require("../config/db");

function requireDB(_req, res, next) {
  const status = getDBStatus();
  if (!status.connected) {
    return res.status(503).json({
      success: false,
      error: "DATABASE_UNAVAILABLE",
      message: status.configured
        ? "MongoDB Atlas is currently unreachable. Verify your network/IP allowlist and MONGODB_URI."
        : "MONGODB_URI is not configured in backend/.env. Add your MongoDB Atlas connection string and restart the server.",
      details: env.publicDemo ? null : status.error || null,
    });
  }
  return next();
}

function validate(schema, target = "body") {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: "Request validation failed.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      });
    }
    req[target] = parsed.data;
    return next();
  };
}

module.exports = { requireDB, validate };
