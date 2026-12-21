const crypto = require("crypto");

function deriveRatingSentiment(rating) {
  const num = Number(rating);
  if (num <= 2) return { ratingSentiment: "negative", label: 0 };
  if (num === 3) return { ratingSentiment: "neutral", label: 1 };
  return { ratingSentiment: "positive", label: 2 };
}

function computeContentHash(productId, reviewText, summary = "") {
  const normalized = [
    String(productId || "").trim().toUpperCase(),
    String(summary || "").trim().toLowerCase().replace(/\s+/g, " "),
    String(reviewText || "").trim().toLowerCase().replace(/\s+/g, " "),
  ].join("|");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function makeUserReviewId(productId, reviewText, timestamp = Date.now()) {
  return (
    "usr_" +
    crypto
      .createHash("sha1")
      .update(`${productId}|${reviewText}|${timestamp}|${Math.random()}`)
      .digest("hex")
      .slice(0, 20)
  );
}

module.exports = {
  deriveRatingSentiment,
  computeContentHash,
  makeUserReviewId,
};
