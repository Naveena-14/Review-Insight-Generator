const env = require("../config/env");
const { z } = require("zod");
const Review = require("../models/Review");
const AspectAnalysis = require("../models/AspectAnalysis");
const { escapeRegex } = require("../middleware/sanitize");
const {
  deriveRatingSentiment,
  computeContentHash,
  makeUserReviewId,
} = require("../utils/sentiment");
const { parseCsvText } = require("../utils/csvParser");
const { recomputeProductStats } = require("../services/productStatsService");
const { predictSentiment } = require("../services/mlClient");
const { parsePageQuery } = require("../middleware/validate");

const createReviewSchema = z.object({
  productId: z.string().trim().min(2).max(64),
  summary: z.string().trim().max(300).optional().default(""),
  review: z.string().trim().min(5).max(10000),
  rating: z.coerce.number().int().min(1).max(5),
  reviewDate: z.string().optional(),
  helpfulVotes: z.coerce.number().int().min(0).optional().default(0),
  totalVotes: z.coerce.number().int().min(0).optional().default(0),
});

const updateReviewSchema = z.object({
  summary: z.string().trim().max(300).optional(),
  review: z.string().trim().min(5).max(10000).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  reviewDate: z.string().optional(),
});

async function listReviews(req, res, next) {
  try {
    const parsedPage = parsePageQuery(req, res);
    if (!parsedPage.valid) return parsedPage.response;
    const page = parsedPage.value;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = (req.query.search || "").trim();
    const productId = (req.query.productId || "").trim();
    const rating = req.query.rating ? Number(req.query.rating) : null;
    const sentiment = (req.query.sentiment || "").trim();
    const sentimentType = req.query.sentimentType === "ml" ? "ml" : "rating";
    const source = (req.query.source || "").trim();
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;
    const sortBy = req.query.sortBy || "reviewDate";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

    const filter = {};
    if (productId && productId !== "all") {
      filter.productId = productId;
    }
    if (rating && Number.isInteger(rating) && rating >= 1 && rating <= 5) {
      filter.rating = rating;
    }
    if (["positive", "neutral", "negative"].includes(sentiment)) {
      if (sentimentType === "ml") {
        filter["mlPrediction.sentiment"] = sentiment;
      } else {
        filter.ratingSentiment = sentiment;
      }
    } else if (sentiment === "unanalyzed" && sentimentType === "ml") {
      filter.mlPrediction = null;
    }
    if (["dataset", "user", "csv"].includes(source)) {
      filter.source = source;
    }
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
    if (search) {
      const rx = { $regex: escapeRegex(search), $options: "i" };
      filter.$or = env.publicDemo ? [{ productId: rx }] : [{ review: rx }, { summary: rx }, { productId: rx }, { reviewId: rx }];
    }

    const allowedSort = new Set([
      "reviewDate",
      "rating",
      "helpfulVotes",
      "createdAt",
      "productId",
    ]);
    const sortField = allowedSort.has(sortBy) ? sortBy : "reviewDate";

    const [items, total] = await Promise.all([
      Review.find(filter)
        .sort({ [sortField]: sortOrder, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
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

async function getReview(req, res, next) {
  try {
    const doc = await Review.findOne({ reviewId: req.params.reviewId }).lean();
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: "REVIEW_NOT_FOUND",
        message: "Review not found.",
      });
    }
    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

async function createReview(req, res, next) {
  try {
    const payload = req.body;
    const productId = payload.productId.toUpperCase();
    const contentHash = computeContentHash(productId, payload.review, payload.summary);

    const existing = await Review.findOne({ contentHash }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        error: "DUPLICATE_REVIEW",
        message: "An identical review already exists for this product.",
      });
    }

    const { ratingSentiment, label } = deriveRatingSentiment(payload.rating);
    const parsedDate = payload.reviewDate ? new Date(payload.reviewDate) : new Date();
    const reviewDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    const doc = await Review.create({
      reviewId: makeUserReviewId(productId, payload.review),
      productId,
      summary: payload.summary || "",
      review: payload.review,
      rating: payload.rating,
      ratingSentiment,
      label,
      reviewDate,
      helpfulVotes: payload.helpfulVotes || 0,
      totalVotes: Math.max(payload.totalVotes || 0, payload.helpfulVotes || 0),
      source: "user",
      mlPrediction: null,
      contentHash,
    });

    await Promise.all([
      recomputeProductStats([productId]),
      AspectAnalysis.deleteMany({ scopeKey: { $in: ["global", `product:${productId}`] } }),
    ]);

    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

async function updateReview(req, res, next) {
  try {
    const doc = await Review.findOne({ reviewId: req.params.reviewId });
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: "REVIEW_NOT_FOUND",
        message: "Review not found.",
      });
    }

    if (doc.source === "dataset") {
      return res.status(403).json({
        success: false,
        error: "DATASET_REVIEW_READONLY",
        message:
          "Original dataset reviews are read-only to preserve source integrity. Only user-created or CSV-imported reviews can be edited.",
      });
    }

    const updates = req.body;
    let textChanged = false;
    if (updates.summary !== undefined) {
      if (updates.summary !== doc.summary) textChanged = true;
      doc.summary = updates.summary;
    }
    if (updates.review !== undefined) {
      if (updates.review !== doc.review) textChanged = true;
      doc.review = updates.review;
    }
    if (updates.rating !== undefined) {
      doc.rating = updates.rating;
      const derived = deriveRatingSentiment(updates.rating);
      doc.ratingSentiment = derived.ratingSentiment;
      doc.label = derived.label;
    }
    if (updates.reviewDate) {
      const d = new Date(updates.reviewDate);
      if (!Number.isNaN(d.getTime())) doc.reviewDate = d;
    }

    doc.contentHash = computeContentHash(doc.productId, doc.review, doc.summary);
    // Clear stale ML prediction if text changed
    if (textChanged) {
      doc.mlPrediction = null;
    }
    await doc.save();

    await Promise.all([
      recomputeProductStats([doc.productId]),
      AspectAnalysis.deleteMany({ scopeKey: { $in: ["global", `product:${doc.productId}`] } }),
    ]);

    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

async function deleteReview(req, res, next) {
  try {
    const doc = await Review.findOne({ reviewId: req.params.reviewId });
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: "REVIEW_NOT_FOUND",
        message: "Review not found.",
      });
    }

    if (doc.source === "dataset") {
      return res.status(403).json({
        success: false,
        error: "DATASET_REVIEW_READONLY",
        message:
          "Original dataset reviews are protected to preserve benchmark integrity. Only user-created or CSV-imported reviews can be deleted.",
      });
    }

    const { productId } = doc;
    await doc.deleteOne();

    await Promise.all([
      recomputeProductStats([productId]),
      AspectAnalysis.deleteMany({ scopeKey: { $in: ["global", `product:${productId}`] } }),
    ]);

    res.json({
      success: true,
      message: "Review deleted successfully.",
      data: { reviewId: req.params.reviewId },
    });
  } catch (err) {
    next(err);
  }
}

async function uploadReviewsCsv(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "MISSING_FILE",
        message: "Please upload a CSV file using the 'file' form field.",
      });
    }

    const csvText = req.file.buffer.toString("utf8");
    const { headers, records } = parseCsvText(csvText);

    if (records.length === 0) {
      return res.status(400).json({
        success: false,
        error: "EMPTY_CSV",
        message: "The uploaded CSV file has no data rows.",
      });
    }

    if (records.length > 2000) {
      return res.status(400).json({
        success: false,
        error: "CSV_TOO_MANY_ROWS",
        message: "Please limit each CSV upload to 2,000 rows or fewer.",
      });
    }

    const hasProduct = headers.some((h) => ["product_id", "productid", "asin"].includes(h));
    const hasReview = headers.some((h) => ["review", "review_text", "text", "body"].includes(h));
    const hasRating = headers.some((h) => ["rating", "stars", "score", "overall"].includes(h));

    if (!hasProduct || !hasReview || !hasRating) {
      return res.status(400).json({
        success: false,
        error: "INVALID_CSV_HEADERS",
        message:
          "CSV must contain columns for product_id (or asin), review (or text), and rating (1-5). Optional: summary, review_date, review_id.",
      });
    }

    const toInsert = [];
    const errors = [];
    const seenHashes = new Set();
    const affectedProducts = new Set();
    let duplicateInFile = 0;

    for (const row of records) {
      const productId = String(
        row.product_id || row.productid || row.asin || ""
      ).trim().toUpperCase();
      const reviewText = String(
        row.review || row.review_text || row.text || row.body || ""
      ).trim();
      const summary = String(row.summary || row.title || "").trim();
      const rating = Number(row.rating || row.stars || row.score || row.overall);
      const rawDate = row.review_date || row.date || "";
      const rawReviewId = String(row.review_id || row.reviewid || "").trim();

      if (!productId || productId.length < 2) {
        errors.push({ row: row.__rowNumber, reason: "Missing or invalid product_id" });
        continue;
      }
      if (!reviewText || reviewText.length < 5) {
        errors.push({ row: row.__rowNumber, reason: "Review text must be at least 5 characters" });
        continue;
      }
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        errors.push({ row: row.__rowNumber, reason: "Rating must be an integer between 1 and 5" });
        continue;
      }

      const contentHash = computeContentHash(productId, reviewText, summary);
      if (seenHashes.has(contentHash)) {
        duplicateInFile += 1;
        continue;
      }
      seenHashes.add(contentHash);

      const parsedDate = rawDate ? new Date(rawDate) : new Date();
      const reviewDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
      const { ratingSentiment, label } = deriveRatingSentiment(rating);

      toInsert.push({
        reviewId: rawReviewId || makeUserReviewId(productId, reviewText, `${row.__rowNumber}_${Date.now()}`),
        productId,
        summary,
        review: reviewText,
        rating,
        ratingSentiment,
        label,
        reviewDate,
        helpfulVotes: Math.max(0, Number(row.helpful_votes || 0) || 0),
        totalVotes: Math.max(0, Number(row.total_votes || 0) || 0),
        source: "csv",
        mlPrediction: null,
        contentHash,
      });
    }

    // Deduplicate against MongoDB by reviewId or contentHash
    const candidateHashes = toInsert.map((r) => r.contentHash);
    const candidateIds = toInsert.map((r) => r.reviewId);
    const existingDocs = await Review.find({
      $or: [
        { contentHash: { $in: candidateHashes } },
        { reviewId: { $in: candidateIds } },
      ],
    })
      .select("contentHash reviewId")
      .lean();

    const existingHashSet = new Set(existingDocs.map((d) => d.contentHash));
    const existingIdSet = new Set(existingDocs.map((d) => d.reviewId));

    const freshDocs = toInsert.filter((doc) => {
      if (existingHashSet.has(doc.contentHash) || existingIdSet.has(doc.reviewId)) {
        return false;
      }
      affectedProducts.add(doc.productId);
      return true;
    });

    const duplicateInDb = toInsert.length - freshDocs.length;

    if (freshDocs.length > 0) {
      await Review.insertMany(freshDocs, { ordered: false });
      const affectedList = [...affectedProducts];
      await Promise.all([
        recomputeProductStats(affectedList),
        AspectAnalysis.deleteMany({
          scopeKey: { $in: ["global", ...affectedList.map((p) => `product:${p}`)] },
        }),
      ]);
    }

    res.status(200).json({
      success: true,
      data: {
        totalRows: records.length,
        inserted: freshDocs.length,
        duplicatesSkipped: duplicateInFile + duplicateInDb,
        invalidRows: errors.length,
        affectedProducts: affectedProducts.size,
        errors: errors.slice(0, 20),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function analyzeSingleReviewSentiment(req, res, next) {
  try {
    const doc = await Review.findOne({ reviewId: req.params.reviewId });
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: "REVIEW_NOT_FOUND",
        message: "Review not found.",
      });
    }

    const pred = await predictSentiment(doc.review, doc.summary);
    doc.mlPrediction = {
      sentiment: pred.label,
      confidence: pred.confidence,
      probabilities: pred.probabilities,
      modelSource: pred.model_source || "distilbert_local",
      modelName: pred.model_name || "distilbert-finetuned",
      analyzedAt: new Date(),
    };
    await doc.save();
    await recomputeProductStats([doc.productId]);

    res.json({
      success: true,
      data: {
        review: doc.toObject(),
        latencyMs: pred.latency_ms,
        agreementWithRating: doc.ratingSentiment === doc.mlPrediction.sentiment,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createReviewSchema,
  updateReviewSchema,
  listReviews,
  getReview,
  createReview,
  updateReview,
  deleteReview,
  uploadReviewsCsv,
  analyzeSingleReviewSentiment,
};
