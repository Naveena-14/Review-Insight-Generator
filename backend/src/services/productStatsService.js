const Product = require("../models/Product");
const Review = require("../models/Review");

/**
 * Recomputes real Product aggregate statistics from stored Review documents.
 * Pass productIds=null to recompute all products in bulk (used by dataset import).
 */
async function recomputeProductStats(productIds = null) {
  const matchStage =
    Array.isArray(productIds) && productIds.length > 0
      ? [{ $match: { productId: { $in: productIds } } }]
      : [];

  const agg = await Review.aggregate([
    ...matchStage,
    {
      $group: {
        _id: "$productId",
        reviewCount: { $sum: 1 },
        averageRating: { $avg: "$rating" },
        r1: { $sum: { $cond: [{ $eq: ["$rating", 1] }, 1, 0] } },
        r2: { $sum: { $cond: [{ $eq: ["$rating", 2] }, 1, 0] } },
        r3: { $sum: { $cond: [{ $eq: ["$rating", 3] }, 1, 0] } },
        r4: { $sum: { $cond: [{ $eq: ["$rating", 4] }, 1, 0] } },
        r5: { $sum: { $cond: [{ $eq: ["$rating", 5] }, 1, 0] } },
        rsPos: {
          $sum: { $cond: [{ $eq: ["$ratingSentiment", "positive"] }, 1, 0] },
        },
        rsNeu: {
          $sum: { $cond: [{ $eq: ["$ratingSentiment", "neutral"] }, 1, 0] },
        },
        rsNeg: {
          $sum: { $cond: [{ $eq: ["$ratingSentiment", "negative"] }, 1, 0] },
        },
        mlPos: {
          $sum: {
            $cond: [{ $eq: ["$mlPrediction.sentiment", "positive"] }, 1, 0],
          },
        },
        mlNeu: {
          $sum: {
            $cond: [{ $eq: ["$mlPrediction.sentiment", "neutral"] }, 1, 0],
          },
        },
        mlNeg: {
          $sum: {
            $cond: [{ $eq: ["$mlPrediction.sentiment", "negative"] }, 1, 0],
          },
        },
        mlAnalyzed: {
          $sum: {
            $cond: [{ $ifNull: ["$mlPrediction.sentiment", false] }, 1, 0],
          },
        },
        firstReviewDate: { $min: "$reviewDate" },
        lastReviewDate: { $max: "$reviewDate" },
        sources: { $addToSet: "$source" },
      },
    },
  ]);

  const foundIds = new Set(agg.map((a) => a._id));
  const bulkOps = agg.map((row) => {
    const source = row.sources.includes("dataset")
      ? "dataset"
      : row.sources.includes("csv")
        ? "csv"
        : "user";
    return {
      updateOne: {
        filter: { productId: row._id },
        update: {
          $set: {
            productId: row._id,
            source,
            reviewCount: row.reviewCount,
            averageRating: Number(row.averageRating.toFixed(4)),
            ratingDistribution: {
              1: row.r1,
              2: row.r2,
              3: row.r3,
              4: row.r4,
              5: row.r5,
            },
            ratingSentimentCounts: {
              positive: row.rsPos,
              neutral: row.rsNeu,
              negative: row.rsNeg,
            },
            mlSentimentCounts: {
              positive: row.mlPos,
              neutral: row.mlNeu,
              negative: row.mlNeg,
              analyzed: row.mlAnalyzed,
            },
            firstReviewDate: row.firstReviewDate,
            lastReviewDate: row.lastReviewDate,
          },
        },
        upsert: true,
      },
    };
  });

  if (bulkOps.length > 0) {
    await Product.bulkWrite(bulkOps, { ordered: false });
  }

  // Clean up any targeted productIds that now have 0 reviews
  if (Array.isArray(productIds) && productIds.length > 0) {
    const emptyIds = productIds.filter((id) => !foundIds.has(id));
    if (emptyIds.length > 0) {
      await Product.deleteMany({ productId: { $in: emptyIds } });
    }
  }

  return bulkOps.length;
}

module.exports = { recomputeProductStats };
