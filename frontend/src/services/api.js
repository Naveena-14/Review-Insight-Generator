const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

export const PUBLIC_DEMO = import.meta.env.VITE_PUBLIC_DEMO === "true";

export class ApiError extends Error {
  constructor(message, status, code, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, { method = "GET", params, body, isFormData = false } = {}) {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "" && val !== "all") {
        url.searchParams.set(key, String(val));
      }
    });
  }

  const headers = {};
  if (!isFormData && body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    throw new ApiError(
      "Cannot reach the backend API server. Verify it is running on port 5000.",
      0,
      "NETWORK_ERROR",
      networkErr.message
    );
  }

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    throw new ApiError(
      json?.message || `Request failed with HTTP ${response.status}`,
      response.status,
      json?.error || "API_ERROR",
      json?.issues || json?.details || null
    );
  }

  return json;
}

export const api = {
  getHealth: () => request("/health"),
  getDashboard: (params) => request("/dashboard", { params }),
  getProductOptions: () => request("/dashboard/product-options"),
  getProducts: (params) => request("/products", { params }),
  getProductDetail: (productId, params) =>
    request(`/products/${encodeURIComponent(productId)}`, { params }),
  getReviews: (params) => request("/reviews", { params }),
  createReview: (data) => request("/reviews", { method: "POST", body: data }),
  updateReview: (reviewId, data) =>
    request(`/reviews/${encodeURIComponent(reviewId)}`, { method: "PUT", body: data }),
  deleteReview: (reviewId) =>
    request(`/reviews/${encodeURIComponent(reviewId)}`, { method: "DELETE" }),
  uploadReviewsCsv: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return request("/reviews/upload-csv", { method: "POST", body: fd, isFormData: true });
  },
  analyzeReviewSentiment: (reviewId) =>
    request(`/reviews/${encodeURIComponent(reviewId)}/analyze`, { method: "POST" }),
  getAspects: (params) => request("/aspects", { params }),
  getAdEvidence: (productId) =>
    request(`/ads/evidence/${encodeURIComponent(productId)}`),
  generateAd: (data) => request("/ads/generate", { method: "POST", body: data }),
  getAds: (params) => request("/ads", { params }),
  saveAd: (data) => request("/ads", { method: "POST", body: data }),
  updateAd: (id, data) => request(`/ads/${id}`, { method: "PUT", body: data }),
  deleteAd: (id) => request(`/ads/${id}`, { method: "DELETE" }),
  getMlHealth: () => request("/ml/health"),
  getMlMetrics: () => request("/ml/metrics"),
  predictTextSentiment: (data) => request("/ml/predict", { method: "POST", body: data }),
};
