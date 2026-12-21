/**
 * Input sanitization helpers: strips MongoDB operator keys ($ / .) from plain objects
 * and safely escapes user-supplied regex search terms.
 */
function stripUnsafeKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripUnsafeKeys);
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("$") || k.includes(".")) continue;
      clean[k] = stripUnsafeKeys(v);
    }
    return clean;
  }
  return value;
}

function sanitizeMiddleware(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = stripUnsafeKeys(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = stripUnsafeKeys(req.query);
  }
  next();
}

function escapeRegex(input) {
  return String(input || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = { sanitizeMiddleware, escapeRegex };
