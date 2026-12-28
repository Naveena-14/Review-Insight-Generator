const Product = require("../models/Product");
const Review = require("../models/Review");
const { escapeRegex } = require("../middleware/sanitize");
const { getOrComputeAspects } = require("../services/aspectService");
const { parsePageQuery } = require("../middleware/validate");

async function listProducts(req, res, next) {
  try {
    const parsedPage = parsePageQuery(req, res);
    if (!parsedPage.valid) return parsedPage.response;
    const page = parsedPage.value;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const search = (req.query.search || "").trim();
    const minRating = req.query.minRating ? Number(req.query.minRating) : null;
    const maxRating = req.query.maxRating ? Number(req.query.maxRating) : null;
    const minReviews = req.query.minReviews ? Number(req.query.minReviews) : null;
    const sortBy = req.query.sortBy || "reviewCount";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

    const filter = {};
    if (search) {
      filter.productId = { $regex: escapeRegex(search), $options: "i" };
    }
    if (minRating !== null && Number.isFinite(minRating)) {
      filter.averageRating = { ...(filter.averageRating || {}), $gte: minRating };
    }
    if (maxRating !== null && Number.isFinite(maxRating)) {
      filter.averageRating = { ...(filter.averageRating || {}), $lte: maxRating };
    }
    if (minReviews !== null && Number.isFinite(minReviews)) {
      filter.reviewCount = { $gte: minReviews };
    }

    const allowedSort = new Set([
      "reviewCount",
      "averageRating",
      "lastReviewDate",
      "productId",
    ]);
    const sortField = allowedSort.has(sortBy) ? sortBy : "reviewCount";

    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort({ [sortField]: sortOrder, productId: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getProductDetail(req, res, next) {
  try {
    const productId = String(req.params.productId || "").trim();
    const product = await Product.findOne({ productId }).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        error: "PRODUCT_NOT_FOUND",
        message: `Product '${productId}' was not found.`,
      });
    }

    const reviewPage = Math.max(1, Number(req.query.page) || 1);
    const reviewLimit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
    const sentiment = req.query.sentiment;
    const reviewFilter = { productId };
    if (["positive", "neutral", "negative"].includes(sentiment)) {
      reviewFilter.ratingSentiment = sentiment;
    }

    const [reviews, totalReviews, trends, aspectAnalysis] = await Promise.all([
      Review.find(reviewFilter)
        .sort({ reviewDate: -1, createdAt: -1 })
        .skip((reviewPage - 1) * reviewLimit)
        .limit(reviewLimit)
        .lean(),
      Review.countDocuments(reviewFilter),
      Review.aggregate([
        { $match: { productId } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$reviewDate" } },
            count: { $sum: 1 },
            avgRating: { $avg: "$rating" },
            positive: {
              $sum: { $cond: [{ $eq: ["$ratingSentiment", "positive"] }, 1, 0] },
            },
            neutral: {
              $sum: { $cond: [{ $eq: ["$ratingSentiment", "neutral"] }, 1, 0] },
            },
            negative: {
              $sum: { $cond: [{ $eq: ["$ratingSentiment", "negative"] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      getOrComputeAspects({
        productId,
        persist: true,
        useMlService: false,
        sampleLimit: 1000,
      }),
    ]);

    const strengths = aspectAnalysis.aspects
      .filter((a) => a.mentions > 0 && a.positive > a.negative)
      .sort((a, b) => b.positive - a.positive)
      .slice(0, 5);

    const weaknesses = aspectAnalysis.aspects
      .filter((a) => a.mentions > 0 && a.negative > 0)
      .sort((a, b) => b.negative - a.negative || b.negativeRatio - a.negativeRatio)
      .slice(0, 5);

    res.json({
      success: true,
      data: {
        product,
        strengths,
        weaknesses,
        aspectMeta: {
          method: aspectAnalysis.method,
          engineSource: aspectAnalysis.engineSource,
          reviewsAnalyzed: aspectAnalysis.reviewsAnalyzed,
          limitations: aspectAnalysis.limitations,
        },
        trends: trends.map((t) => ({
          month: t._id,
          count: t.count,
          avgRating: Number(t.avgRating.toFixed(2)),
          positive: t.positive,
          neutral: t.neutral,
          negative: t.negative,
        })),
        reviews,
        reviewPagination: {
          page: reviewPage,
          limit: reviewLimit,
          total: totalReviews,
          totalPages: Math.max(1, Math.ceil(totalReviews / reviewLimit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listProducts, getProductDetail };
