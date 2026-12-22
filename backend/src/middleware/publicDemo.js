// Defense-in-depth: the production MongoDB account must also have only read permission.
const ALLOWED_POSTS = new Set(["/ml/predict", "/ads/generate"]);
function isPublicRequestAllowed(method, path) {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return true;
  const normalized = path.toLowerCase().replace(/\/+$/, "");
  return method === "POST" && ALLOWED_POSTS.has(normalized);
}
function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  if (typeof value.toHexString === "function") return value.toHexString();
  const output = {};
  const isReviewRecord = Object.prototype.hasOwnProperty.call(value, "reviewId") && typeof value.review === "string";
  for (const [key, val] of Object.entries(value)) {
    if (["contentHash", "model_path", "model_error", "service_url", "excerpt"].includes(key)) continue;
    if (["positiveExcerpts", "negativeExcerpts", "positive_excerpts", "negative_excerpts", "sample_quotes"].includes(key)) {
      output[key] = [];
    } else if (isReviewRecord && key === "review") {
      output[key] = "Review text withheld in the public demo.";
    } else if (isReviewRecord && key === "summary") {
      output[key] = "";
    } else {
      output[key] = redact(val);
    }
  }
  return output;
}
function publicDemoMiddleware(req, res, next) {
  if (!isPublicRequestAllowed(req.method, req.path)) {
    return res.status(403).json({ success: false, error: "PUBLIC_DEMO_READ_ONLY", message: "Shared database edits are disabled in the public demo. Use the live model tester or generate a draft instead." });
  }
  const originalJson = res.json.bind(res);
  res.json = (body) => originalJson(redact(body));
  return next();
}
module.exports = { isPublicRequestAllowed, redact, publicDemoMiddleware };
