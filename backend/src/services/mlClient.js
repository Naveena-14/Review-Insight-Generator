const env = require("../config/env");

class MlServiceError extends Error {
  constructor(message, statusCode = 503, code = "ML_SERVICE_UNAVAILABLE", details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

async function requestMl(path, { method = "GET", body = null, timeoutMs = env.mlServiceTimeoutMs } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${env.mlServiceUrl}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(env.mlServiceToken ? { "X-ML-Service-Token": env.mlServiceToken } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!response.ok) {
      const detail = json && json.detail ? json.detail : json;
      const msg =
        (detail && detail.message) ||
        (typeof detail === "string" ? detail : `ML service returned HTTP ${response.status}`);
      throw new MlServiceError(
        msg,
        response.status === 503 ? 503 : response.status,
        (detail && detail.error) || "ML_SERVICE_ERROR",
        detail
      );
    }

    return json;
  } catch (err) {
    if (err instanceof MlServiceError) throw err;
    if (err.name === "AbortError") {
      throw new MlServiceError(
        `ML service request timed out after ${timeoutMs} ms.`,
        504,
        "ML_SERVICE_TIMEOUT"
      );
    }
    throw new MlServiceError(
      `Unable to reach FastAPI ML service at ${env.mlServiceUrl}. Start ml-service to enable live DistilBERT predictions.`,
      503,
      "ML_SERVICE_UNAVAILABLE",
      { reason: err.message }
    );
  } finally {
    clearTimeout(timer);
  }
}

async function getMlHealth() {
  try {
    const data = await requestMl("/health", { timeoutMs: 4000 });
    return { reachable: true, ...data };
  } catch (err) {
    return {
      reachable: false,
      status: "unavailable",
      model_loaded: false,
      model_error: err.message,
      service_url: env.mlServiceUrl,
    };
  }
}

async function predictSentiment(text, summary = "") {
  return requestMl("/predict/sentiment", {
    method: "POST",
    body: { text, summary: summary || null },
  });
}

async function predictSentimentBatch(items) {
  return requestMl("/predict/sentiment/batch", {
    method: "POST",
    body: { items },
    timeoutMs: Math.max(env.mlServiceTimeoutMs, 60000),
  });
}

async function analyzeAspectsViaMl(reviews, maxExcerptsPerAspect = 3) {
  return requestMl("/analyze/aspects", {
    method: "POST",
    body: {
      reviews: reviews.map((r) => ({
        review_id: r.reviewId || r.review_id || null,
        text: r.review || r.text || "",
        summary: r.summary || null,
        rating: r.rating || null,
      })),
      max_excerpts_per_aspect: maxExcerptsPerAspect,
    },
    timeoutMs: 30000,
  });
}

async function generateAdViaMl(payload) {
  return requestMl("/generate/ad", {
    method: "POST",
    body: payload,
    timeoutMs: 25000,
  });
}

module.exports = {
  MlServiceError,
  getMlHealth,
  predictSentiment,
  predictSentimentBatch,
  analyzeAspectsViaMl,
  generateAdViaMl,
};
