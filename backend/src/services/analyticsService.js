const Review = require("../models/Review");
const AspectAnalysis = require("../models/AspectAnalysis");
const { getOrComputeAspects } = require("./aspectService");

function buildMatchFilter({ productId, startDate, endDate }) {
  const match = {};
  if (productId && productId !== "all") {
    match.productId = String(productId).trim();
  }
  if (startDate || endDate) {
    match.reviewDate = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) match.reviewDate.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        // Include full end date
        if (String(endDate).length <= 10) {
          e.setUTCHours(23, 59, 59, 999);
        }
        match.reviewDate.$lte = e;
      }
    }
    if (Object.keys(match.reviewDate).length === 0) {
      delete match.reviewDate;
    }
  }
  return match;
}

async function getDashboardData({ productId, startDate, endDate }) {
  const match = buildMatchFilter({ productId, startDate, endDate });

  const [facetResult] = await Review.aggregate([
    { $match: match },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalReviews: { $sum: 1 },
              uniqueProductSet: { $addToSet: "$productId" },
              averageRating: { $avg: "$rating" },
              minDate: { $min: "$reviewDate" },
              maxDate: { $max: "$reviewDate" },
              positive: {
                $sum: { $cond: [{ $eq: ["$ratingSentiment", "positive"] }, 1, 0] },
              },
              neutral: {
                $sum: { $cond: [{ $eq: ["$ratingSentiment", "neutral"] }, 1, 0] },
              },
              negative: {
                $sum: { $cond: [{ $eq: ["$ratingSentiment", "negative"] }, 1, 0] },
              },
              mlAnalyzed: {
                $sum: {
                  $cond: [{ $ifNull: ["$mlPrediction.sentiment", false] }, 1, 0],
                },
              },
              mlPositive: {
                $sum: {
                  $cond: [{ $eq: ["$mlPrediction.sentiment", "positive"] }, 1, 0],
                },
              },
              mlNeutral: {
                $sum: {
                  $cond: [{ $eq: ["$mlPrediction.sentiment", "neutral"] }, 1, 0],
                },
              },
              mlNegative: {
                $sum: {
                  $cond: [{ $eq: ["$mlPrediction.sentiment", "negative"] }, 1, 0],
                },
              },
            },
          },
        ],
        ratingDistribution: [
          { $group: { _id: "$rating", count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        trends: [
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$reviewDate" },
              },
              count: { $sum: 1 },
              positive: {
                $sum: { $cond: [{ $eq: ["$ratingSentiment", "positive"] }, 1, 0] },
              },
              neutral: {
                $sum: { $cond: [{ $eq: ["$ratingSentiment", "neutral"] }, 1, 0] },
              },
              negative: {
                $sum: { $cond: [{ $eq: ["$ratingSentiment", "negative"] }, 1, 0] },
              },
              avgRating: { $avg: "$rating" },
            },
          },
          { $sort: { _id: 1 } },
        ],
        productComparison: [
          {
            $group: {
              _id: "$productId",
              reviewCount: { $sum: 1 },
              averageRating: { $avg: "$rating" },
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
          { $sort: { reviewCount: -1 } },
          { $limit: 10 },
        ],
        recentReviews: [
          { $sort: { reviewDate: -1, createdAt: -1 } },
          { $limit: 8 },
          {
            $project: {
              _id: 0,
              reviewId: 1,
              productId: 1,
              summary: 1,
              review: 1,
              rating: 1,
              ratingSentiment: 1,
              mlPrediction: 1,
              reviewDate: 1,
              helpfulVotes: 1,
              totalVotes: 1,
              source: 1,
            },
          },
        ],
      },
    },
  ]);

  const rawSummary = facetResult.summary[0] || {
    totalReviews: 0,
    uniqueProductSet: [],
    averageRating: 0,
    minDate: null,
    maxDate: null,
    positive: 0,
    neutral: 0,
    negative: 0,
    mlAnalyzed: 0,
    mlPositive: 0,
    mlNeutral: 0,
    mlNegative: 0,
  };

  const total = rawSummary.totalReviews || 0;
  const pct = (n) => (total ? Number(((n / total) * 100).toFixed(2)) : 0);

  const ratingMap = new Map(
    facetResult.ratingDistribution.map((r) => [r._id, r.count])
  );
  const ratingDistribution = [1, 2, 3, 4, 5].map((star) => ({
    rating: star,
    label: `${star} Star${star > 1 ? "s" : ""}`,
    count: ratingMap.get(star) || 0,
    percentage: pct(ratingMap.get(star) || 0),
  }));

  // Fetch cached/computed aspects for global or specific product
  let aspectSnapshot = null;
  if (total > 0) {
    const isSingleProduct = productId && productId !== "all";
    const scopeKey = isSingleProduct ? `product:${productId}` : "global";
    const hasDateFilter = Boolean(startDate || endDate);

    if (!hasDateFilter) {
      const existing = await AspectAnalysis.findOne({ scopeKey }).lean();
      if (existing) {
        aspectSnapshot = existing;
      } else if (isSingleProduct) {
        aspectSnapshot = await getOrComputeAspects({
          productId,
          persist: true,
          useMlService: false,
        });
      } else {
        aspectSnapshot = await getOrComputeAspects({
          productId: null,
          persist: true,
          useMlService: false,
          sampleLimit: 10000,
        });
      }
    } else {
      aspectSnapshot = await getOrComputeAspects({
        productId: isSingleProduct ? productId : null,
        startDate,
        endDate,
        persist: false,
        useMlService: false,
        sampleLimit: 3000,
      });
    }
  }

  return {
    filters: {
      productId: productId && productId !== "all" ? productId : null,
      startDate: startDate || null,
      endDate: endDate || null,
    },
    summary: {
      totalReviews: total,
      uniqueProducts: rawSummary.uniqueProductSet.length,
      averageRating: total ? Number(rawSummary.averageRating.toFixed(2)) : 0,
      dateRange: {
        min: rawSummary.minDate,
        max: rawSummary.maxDate,
      },
      ratingSentiment: {
        positive: rawSummary.positive,
        neutral: rawSummary.neutral,
        negative: rawSummary.negative,
        positivePct: pct(rawSummary.positive),
        neutralPct: pct(rawSummary.neutral),
        negativePct: pct(rawSummary.negative),
      },
      mlSentiment: {
        analyzed: rawSummary.mlAnalyzed,
        coveragePct: pct(rawSummary.mlAnalyzed),
        positive: rawSummary.mlPositive,
        neutral: rawSummary.mlNeutral,
        negative: rawSummary.mlNegative,
      },
    },
    ratingDistribution,
    trends: facetResult.trends.map((t) => ({
      month: t._id,
      count: t.count,
      positive: t.positive,
      neutral: t.neutral,
      negative: t.negative,
      avgRating: Number(t.avgRating.toFixed(2)),
    })),
    frequentAspects: aspectSnapshot
      ? aspectSnapshot.aspects
          .filter((a) => a.mentions > 0)
          .slice(0, 8)
          .map((a) => ({
            aspect: a.aspect,
            mentions: a.mentions,
            positive: a.positive,
            neutral: a.neutral,
            negative: a.negative,
            mixed: a.mixed,
            netScore: a.netScore,
          }))
      : [],
    aspectMeta: aspectSnapshot
      ? {
          method: aspectSnapshot.method,
          engineSource: aspectSnapshot.engineSource,
          reviewsAnalyzed: aspectSnapshot.reviewsAnalyzed,
        }
      : null,
    productComparison: facetResult.productComparison.map((p) => ({
      productId: p._id,
      reviewCount: p.reviewCount,
      averageRating: Number(p.averageRating.toFixed(2)),
      positive: p.positive,
      neutral: p.neutral,
      negative: p.negative,
      positivePct: p.reviewCount
        ? Number(((p.positive / p.reviewCount) * 100).toFixed(1))
        : 0,
    })),
    recentReviews: facetResult.recentReviews,
  };
}

module.exports = { getDashboardData, buildMatchFilter };
