const mongoose = require("mongoose");

const excerptSchema = new mongoose.Schema(
  {
    reviewId: { type: String, default: null },
    rating: { type: Number, default: null },
    sentiment: {
      type: String,
      enum: ["positive", "neutral", "negative", "mixed"],
    },
    excerpt: String,
    matchedTerms: [String],
  },
  { _id: false }
);

const aspectItemSchema = new mongoose.Schema(
  {
    aspect: { type: String, required: true },
    mentions: { type: Number, default: 0 },
    positive: { type: Number, default: 0 },
    neutral: { type: Number, default: 0 },
    negative: { type: Number, default: 0 },
    mixed: { type: Number, default: 0 },
    positiveRatio: { type: Number, default: 0 },
    negativeRatio: { type: Number, default: 0 },
    netScore: { type: Number, default: 0 },
    positiveExcerpts: { type: [excerptSchema], default: [] },
    negativeExcerpts: { type: [excerptSchema], default: [] },
    recommendation: { type: String, default: null },
  },
  { _id: false }
);

const aspectAnalysisSchema = new mongoose.Schema(
  {
    scopeKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    productId: {
      type: String,
      default: null,
      index: true,
    },
    method: {
      type: String,
      default: "heuristic_whole_word_contextual",
    },
    engineSource: {
      type: String,
      enum: ["ml_service", "backend_heuristic_fallback"],
      default: "backend_heuristic_fallback",
    },
    reviewsAnalyzed: { type: Number, default: 0 },
    totalAspectMentions: { type: Number, default: 0 },
    aspects: { type: [aspectItemSchema], default: [] },
    limitations: { type: [String], default: [] },
    analyzedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model("AspectAnalysis", aspectAnalysisSchema);
