const { getOrComputeAspects } = require("../services/aspectService");

async function getAspectInsights(req, res, next) {
  try {
    const productId = (req.query.productId || "").trim() || null;
    const startDate = req.query.startDate || null;
    const endDate = req.query.endDate || null;
    const forceRefresh = req.query.refresh === "true";

    const result = await getOrComputeAspects({
      productId,
      startDate,
      endDate,
      forceRefresh,
      persist: true,
      useMlService: true,
      sampleLimit: productId && productId !== "all" ? 2000 : 10000,
    });

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAspectInsights };
