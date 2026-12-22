const fs = require("fs");
const { z } = require("zod");
const env = require("../config/env");
const { getMlHealth, predictSentiment, predictSentimentBatch } = require("../services/mlClient");

const singleTextSchema = z.object({
  text: z.string().trim().min(1).max(10000),
  summary: z.string().trim().max(500).optional().default(""),
});

const batchSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        text: z.string().trim().min(1).max(10000),
        summary: z.string().trim().max(500).optional(),
      })
    )
    .min(1)
    .max(200),
});

async function mlHealth(_req, res) {
  const health = await getMlHealth();
  res.status(health.reachable ? 200 : 503).json({
    success: health.reachable,
    data: env.publicDemo ? { reachable: health.reachable, status: health.status, model_loaded: health.model_loaded, model_name: health.model_name, device: health.device, max_length: health.max_length, ad_generation_provider: health.ad_generation_provider } : health,
  });
}

async function predictText(req, res, next) {
  try {
    const result = await predictSentiment(req.body.text, req.body.summary);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function predictBatch(req, res, next) {
  try {
    const result = await predictSentimentBatch(req.body.items);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getModelMetrics(_req, res, next) {
  try {
    const metrics = fs.existsSync(env.modelMetricsPath)
      ? JSON.parse(fs.readFileSync(env.modelMetricsPath, "utf8"))
      : null;
    const datasetReport = fs.existsSync(env.datasetReportPath)
      ? JSON.parse(fs.readFileSync(env.datasetReportPath, "utf8"))
      : null;

    if (!metrics && !datasetReport) {
      return res.status(404).json({
        success: false,
        error: "METRICS_NOT_FOUND",
        message: "metrics.json and dataset_report.json were not found in data/.",
      });
    }

    res.json({
      success: true,
      data: {
        metrics,
        datasetReport,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  singleTextSchema,
  batchSchema,
  mlHealth,
  predictText,
  predictBatch,
  getModelMetrics,
};
