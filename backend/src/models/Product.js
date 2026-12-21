const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    // Preserved strictly from real data; never fabricated
    displayLabel: {
      type: String,
      default: null,
    },
    source: {
      type: String,
      enum: ["dataset", "user", "csv"],
      default: "dataset",
    },
    reviewCount: { type: Number, default: 0, index: true },
    averageRating: { type: Number, default: 0, index: true },
    ratingDistribution: {
      1: { type: Number, default: 0 },
      2: { type: Number, default: 0 },
      3: { type: Number, default: 0 },
      4: { type: Number, default: 0 },
      5: { type: Number, default: 0 },
    },
    ratingSentimentCounts: {
      positive: { type: Number, default: 0 },
      neutral: { type: Number, default: 0 },
      negative: { type: Number, default: 0 },
    },
    mlSentimentCounts: {
      positive: { type: Number, default: 0 },
      neutral: { type: Number, default: 0 },
      negative: { type: Number, default: 0 },
      analyzed: { type: Number, default: 0 },
    },
    firstReviewDate: { type: Date, default: null },
    lastReviewDate: { type: Date, default: null, index: true },
    topPositiveAspects: {
      type: [
        {
          aspect: String,
          positive: Number,
          mentions: Number,
        },
      ],
      default: [],
    },
    topNegativeAspects: {
      type: [
        {
          aspect: String,
          negative: Number,
          mentions: Number,
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productSchema.index({ averageRating: -1, reviewCount: -1 });

module.exports = mongoose.model("Product", productSchema);
