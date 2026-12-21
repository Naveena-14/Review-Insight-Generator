const mongoose = require("mongoose");

const advertisementSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    tone: {
      type: String,
      enum: ["professional", "premium", "friendly", "persuasive"],
      required: true,
    },
    outputFormat: {
      type: String,
      enum: ["social_caption", "product_description", "short_ad"],
      required: true,
    },
    headline: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    callToAction: { type: String, default: "", trim: true },
    fullText: { type: String, required: true, trim: true },
    groundedAspects: { type: [String], default: [] },
    evidenceSnapshot: {
      reviewCount: { type: Number, default: 0 },
      averageRating: { type: Number, default: null },
      positivePercentage: { type: Number, default: null },
      aspects: [
        {
          aspect: String,
          positiveMentions: Number,
          totalMentions: Number,
        },
      ],
    },
    generationMode: {
      type: String,
      enum: ["template_fallback", "llm_generated"],
      default: "template_fallback",
    },
    providerLabel: {
      type: String,
      default: "Template-based grounded fallback",
    },
    isEdited: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

advertisementSchema.index({ productId: 1, createdAt: -1 });

module.exports = mongoose.model("Advertisement", advertisementSchema);
