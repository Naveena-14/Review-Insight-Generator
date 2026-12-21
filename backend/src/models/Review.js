const mongoose = require("mongoose");

const mlPredictionSchema = new mongoose.Schema(
  {
    sentiment: {
      type: String,
      enum: ["negative", "neutral", "positive"],
      required: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      required: true,
    },
    probabilities: {
      negative: { type: Number, default: 0 },
      neutral: { type: Number, default: 0 },
      positive: { type: Number, default: 0 },
    },
    modelSource: {
      type: String,
      default: "distilbert_local",
    },
    modelName: {
      type: String,
      default: null,
    },
    analyzedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    reviewId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    productId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    review: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      default: "",
      trim: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      index: true,
    },
    // Explicitly rating-derived sentiment (distinct from ML-predicted sentiment)
    ratingSentiment: {
      type: String,
      enum: ["negative", "neutral", "positive"],
      required: true,
      index: true,
    },
    label: {
      type: Number,
      enum: [0, 1, 2],
      required: true,
    },
    reviewDate: {
      type: Date,
      required: true,
      index: true,
    },
    helpfulVotes: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalVotes: {
      type: Number,
      default: 0,
      min: 0,
    },
    source: {
      type: String,
      enum: ["dataset", "user", "csv"],
      default: "dataset",
      index: true,
    },
    // Optional ML prediction populated strictly from the fine-tuned DistilBERT service
    mlPrediction: {
      type: mlPredictionSchema,
      default: null,
    },
    contentHash: {
      type: String,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

reviewSchema.index({ productId: 1, reviewDate: -1 });
reviewSchema.index({ ratingSentiment: 1, reviewDate: -1 });
reviewSchema.index({ "mlPrediction.sentiment": 1 });
reviewSchema.index({ review: "text", summary: "text", productId: "text" });

module.exports = mongoose.model("Review", reviewSchema);
