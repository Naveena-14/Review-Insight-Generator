const { getDashboardData } = require("../services/analyticsService");
const Product = require("../models/Product");

async function getDashboard(req, res, next) {
  try {
    const { productId, startDate, endDate } = req.query;
    const data = await getDashboardData({ productId, startDate, endDate });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getProductOptions(_req, res, next) {
  try {
    const products = await Product.find({})
      .select("productId reviewCount averageRating -_id")
      .sort({ reviewCount: -1, productId: 1 })
      .lean();
    res.json({ success: true, data: products });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboard, getProductOptions };
