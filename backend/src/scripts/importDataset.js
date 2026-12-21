const fs = require("fs");
const env = require("../config/env");
const { connectDB, disconnectDB } = require("../config/db");
const Review = require("../models/Review");
const AspectAnalysis = require("../models/AspectAnalysis");
const { computeContentHash, deriveRatingSentiment } = require("../utils/sentiment");
const { recomputeProductStats } = require("../services/productStatsService");
const { getOrComputeAspects } = require("../services/aspectService");

const BATCH_SIZE = 500;

async function run() {
  if (!fs.existsSync(env.datasetPath)) {
    throw new Error(`Dataset file not found at ${env.datasetPath}`);
  }

  const connected = await connectDB();
  if (!connected) {
    throw new Error("Cannot import dataset without an active MongoDB Atlas connection.");
  }

  console.log(`[IMPORT] Reading ${env.datasetPath} ...`);
  const raw = JSON.parse(fs.readFileSync(env.datasetPath, "utf8"));
  if (!Array.isArray(raw)) {
    throw new Error("Expected demo_reviews.json to contain a JSON array.");
  }

  console.log(`[IMPORT] Found ${raw.length} records in source JSON.`);

  let inserted = 0;
  let skippedDuplicates = 0;
  let invalid = 0;

  for (let i = 0; i < raw.length; i += BATCH_SIZE) {
    const chunk = raw.slice(i, i + BATCH_SIZE);
    const ops = [];

    for (const item of chunk) {
      const reviewId = String(item.review_id || "").trim();
      const productId = String(item.product_id || "").trim();
      const reviewText = String(item.review || "").trim();
      const rating = Number(item.rating);

      if (!reviewId || !productId || !reviewText || !Number.isFinite(rating) || rating < 1 || rating > 5) {
        invalid += 1;
        continue;
      }

      const derived = deriveRatingSentiment(rating);
      const ratingSentiment = ["negative", "neutral", "positive"].includes(item.rating_sentiment)
        ? item.rating_sentiment
        : derived.ratingSentiment;
      const label = [0, 1, 2].includes(item.label) ? item.label : derived.label;
      const parsedDate = item.review_date ? new Date(`${item.review_date}T00:00:00.000Z`) : new Date();
      const reviewDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

      ops.push({
        updateOne: {
          filter: { reviewId },
          update: {
            $setOnInsert: {
              reviewId,
              productId,
              review: reviewText,
              summary: String(item.summary || "").trim(),
              rating,
              ratingSentiment,
              label,
              reviewDate,
              helpfulVotes: Math.max(0, Number(item.helpful_votes) || 0),
              totalVotes: Math.max(0, Number(item.total_votes) || 0),
              source: "dataset",
              mlPrediction: null,
              contentHash: computeContentHash(productId, reviewText, item.summary || ""),
            },
          },
          upsert: true,
        },
      });
    }

    if (ops.length > 0) {
      const result = await Review.bulkWrite(ops, { ordered: false });
      inserted += result.upsertedCount || 0;
      skippedDuplicates += result.matchedCount || 0;
    }

    const done = Math.min(i + BATCH_SIZE, raw.length);
    if (done % 2000 === 0 || done === raw.length) {
      console.log(`[IMPORT] Progress: ${done}/${raw.length} (inserted=${inserted}, existing=${skippedDuplicates})`);
    }
  }

  console.log("[IMPORT] Recomputing product aggregate statistics...");
  const productCount = await recomputeProductStats(null);

  console.log("[IMPORT] Computing global aspect analysis snapshot...");
  await AspectAnalysis.deleteOne({ scopeKey: "global" });
  const globalAspects = await getOrComputeAspects({
    productId: null,
    forceRefresh: true,
    persist: true,
    useMlService: false,
    sampleLimit: 10000,
  });

  const totalStored = await Review.countDocuments();
  console.log("\n[IMPORT] Completed successfully:");
  console.log(`  Source rows:         ${raw.length}`);
  console.log(`  Newly inserted:      ${inserted}`);
  console.log(`  Already existed:     ${skippedDuplicates}`);
  console.log(`  Invalid skipped:     ${invalid}`);
  console.log(`  Total in MongoDB:    ${totalStored}`);
  console.log(`  Unique products:     ${productCount}`);
  console.log(`  Global aspect hits:  ${globalAspects.totalAspectMentions}`);

  await disconnectDB();
}

run().catch(async (err) => {
  console.error("[IMPORT] Failed:", err.message);
  await disconnectDB();
  process.exit(1);
});
