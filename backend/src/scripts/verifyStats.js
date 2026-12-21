const fs = require("fs");
const env = require("../config/env");
const { connectDB, disconnectDB } = require("../config/db");
const Review = require("../models/Review");
const Product = require("../models/Product");

async function run() {
  const source = JSON.parse(fs.readFileSync(env.datasetPath, "utf8"));
  const connected = await connectDB();
  if (!connected) {
    throw new Error("Database not connected. Configure MONGODB_URI in backend/.env first.");
  }

  const srcProducts = new Set(source.map((r) => r.product_id)).size;
  const srcAvgRating =
    source.reduce((sum, r) => sum + Number(r.rating), 0) / source.length;
  const srcCounts = { positive: 0, neutral: 0, negative: 0 };
  source.forEach((r) => {
    srcCounts[r.rating_sentiment] = (srcCounts[r.rating_sentiment] || 0) + 1;
  });

  const [dbStats] = await Review.aggregate([
    { $match: { source: "dataset" } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        products: { $addToSet: "$productId" },
        avgRating: { $avg: "$rating" },
        positive: { $sum: { $cond: [{ $eq: ["$ratingSentiment", "positive"] }, 1, 0] } },
        neutral: { $sum: { $cond: [{ $eq: ["$ratingSentiment", "neutral"] }, 1, 0] } },
        negative: { $sum: { $cond: [{ $eq: ["$ratingSentiment", "negative"] }, 1, 0] } },
      },
    },
  ]);

  const productDocs = await Product.countDocuments();
  console.log("=== Dataset vs MongoDB Verification ===");
  console.log("Source rows:       ", source.length, "| DB dataset rows:", dbStats?.count ?? 0);
  console.log("Source products:   ", srcProducts, "| DB unique products:", dbStats?.products?.length ?? 0, "| Product collection:", productDocs);
  console.log("Source avg rating: ", srcAvgRating.toFixed(4), "| DB avg rating:", (dbStats?.avgRating ?? 0).toFixed(4));
  console.log("Source sentiment:  ", srcCounts);
  console.log("DB sentiment:      ", {
    positive: dbStats?.positive ?? 0,
    neutral: dbStats?.neutral ?? 0,
    negative: dbStats?.negative ?? 0,
  });

  const ok =
    dbStats &&
    dbStats.count === source.length &&
    dbStats.products.length === srcProducts &&
    dbStats.positive === srcCounts.positive &&
    dbStats.neutral === srcCounts.neutral &&
    dbStats.negative === srcCounts.negative;

  await disconnectDB();
  if (!ok) {
    console.error("MISMATCH DETECTED.");
    process.exit(1);
  }
  console.log("VERIFICATION PASSED: MongoDB matches source dataset exactly.");
}

run().catch(async (err) => {
  console.error("[VERIFY] Error:", err.message);
  await disconnectDB();
  process.exit(1);
});
