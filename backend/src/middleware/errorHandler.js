function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: "NOT_FOUND",
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      error: "FILE_TOO_LARGE",
      message: "Uploaded CSV file exceeds the maximum allowed size (5 MB).",
    });
  }

  if (err && err.name === "CastError") {
    return res.status(400).json({
      success: false,
      error: "INVALID_ID",
      message: `Invalid value for field '${err.path}'.`,
    });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      error: "DUPLICATE_ENTRY",
      message: "A record with the same unique identifier already exists.",
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isProd = process.env.NODE_ENV === "production";

  if (statusCode >= 500) {
    console.error("[ERROR]", err);
  }

  return res.status(statusCode).json({
    success: false,
    error: err.code || "INTERNAL_ERROR",
    message:
      statusCode >= 500 && isProd
        ? "An unexpected server error occurred."
        : err.message || "An unexpected error occurred.",
  });
}

module.exports = { notFoundHandler, errorHandler };
