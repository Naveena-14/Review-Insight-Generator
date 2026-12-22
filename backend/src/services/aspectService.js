const env = require("../config/env");
const Review = require("../models/Review");
const Product = require("../models/Product");
const AspectAnalysis = require("../models/AspectAnalysis");
const { analyzeAspectsLocally } = require("../utils/aspectAnalyzer");
const { analyzeAspectsViaMl } = require("./mlClient");

function normalizeMlAspectResponse(mlResult) {
  return {
    method: mlResult.method || "heuristic_whole_word_contextual",
    engineSource: "ml_service",
    reviewsAnalyzed: mlResult.reviews_analyzed,
    totalAspectMentions: mlResult.total_aspect_mentions,
    aspects: (mlResult.aspects || []).map((a) => ({
      aspect: a.aspect,
      mentions: a.mentions,
      positive: a.positive,
      neutral: a.neutral,
      negative: a.negative,
      mixed: a.mixed,
      positiveRatio: a.positive_ratio,
      negativeRatio: a.negative_ratio,
      netScore: a.net_score,
      positiveExcerpts: (a.positive_excerpts || []).map((e) => ({
        reviewId: e.review_id || null,
        rating: e.rating || null,
        sentiment: e.sentiment,
        excerpt: e.excerpt,
        matchedTerms: e.matched_terms || [],
      })),
      negativeExcerpts: (a.negative_excerpts || []).map((e) => ({
        reviewId: e.review_id || null,
        rating: e.rating || null,
        sentiment: e.sentiment,
        excerpt: e.excerpt,
        matchedTerms: e.matched_terms || [],
      })),
      recommendation: a.recommendation || null,
    })),
    limitations: mlResult.limitations || [],
  };
}

async function getOrComputeAspects({
  productId = null,
  startDate = null,
  endDate = null,
  forceRefresh = false,
  persist = true,
  useMlService = true,
  sampleLimit = 10000,
  maxExcerpts = 3,
} = {}) {
  // Public visitors may read cached results but cannot create or refresh them in MongoDB.
  if (env.publicDemo) { forceRefresh = false; useMlService = false; }
  const isGlobal = !productId || productId === "all";
  const hasDateFilter = Boolean(startDate || endDate);
  const scopeKey = isGlobal ? "global" : `product:${productId}`;

  if (!forceRefresh && !hasDateFilter && persist) {
    const cached = await AspectAnalysis.findOne({ scopeKey }).lean();
    if (cached) return cached;
  }

  const filter = {};
  if (!isGlobal) filter.productId = productId;
  if (startDate || endDate) {
    filter.reviewDate = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) filter.reviewDate.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        if (String(endDate).length <= 10) e.setUTCHours(23, 59, 59, 999);
        filter.reviewDate.$lte = e;
      }
    }
    if (Object.keys(filter.reviewDate).length === 0) delete filter.reviewDate;
  }

  const reviews = await Review.find(filter)
    .select("reviewId productId review summary rating reviewDate")
    .sort({ reviewDate: -1 })
    .limit(sampleLimit)
    .lean();

  let computed;
  // Send up to 2000 reviews to FastAPI (its request cap) or run deterministic local analyzer for full dataset
  if (useMlService && reviews.length > 0 && reviews.length <= 2000) {
    try {
      const mlRes = await analyzeAspectsViaMl(reviews, maxExcerpts);
      computed = normalizeMlAspectResponse(mlRes);
    } catch {
      computed = analyzeAspectsLocally(reviews, maxExcerpts);
    }
  } else {
    computed = analyzeAspectsLocally(reviews, maxExcerpts);
  }

  const docData = {
    scopeKey,
    productId: isGlobal ? null : productId,
    method: computed.method,
    engineSource: computed.engineSource,
    reviewsAnalyzed: computed.reviewsAnalyzed,
    totalAspectMentions: computed.totalAspectMentions,
    aspects: computed.aspects,
    limitations: computed.limitations,
    analyzedAt: new Date(),
  };

  if (persist && !hasDateFilter && !env.publicDemo) {
    await AspectAnalysis.findOneAndUpdate({ scopeKey }, { $set: docData }, { upsert: true });

    if (!isGlobal) {
      const topPositiveAspects = computed.aspects
        .filter((a) => a.positive > 0)
        .sort((a, b) => b.positive - a.positive)
        .slice(0, 4)
        .map((a) => ({ aspect: a.aspect, positive: a.positive, mentions: a.mentions }));
      const topNegativeAspects = computed.aspects
        .filter((a) => a.negative > 0)
        .sort((a, b) => b.negative - a.negative)
        .slice(0, 4)
        .map((a) => ({ aspect: a.aspect, negative: a.negative, mentions: a.mentions }));
      await Product.updateOne(
        { productId },
        { $set: { topPositiveAspects, topNegativeAspects } }
      );
    }
  }

  return docData;
}

module.exports = { getOrComputeAspects };
