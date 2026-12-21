const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCsvText } = require("../src/utils/csvParser");
const { deriveRatingSentiment, computeContentHash } = require("../src/utils/sentiment");
const { analyzeAspectsLocally } = require("../src/utils/aspectAnalyzer");

test("deriveRatingSentiment maps 1-5 stars accurately", () => {
  assert.deepEqual(deriveRatingSentiment(1), { ratingSentiment: "negative", label: 0 });
  assert.deepEqual(deriveRatingSentiment(2), { ratingSentiment: "negative", label: 0 });
  assert.deepEqual(deriveRatingSentiment(3), { ratingSentiment: "neutral", label: 1 });
  assert.deepEqual(deriveRatingSentiment(4), { ratingSentiment: "positive", label: 2 });
  assert.deepEqual(deriveRatingSentiment(5), { ratingSentiment: "positive", label: 2 });
});

test("computeContentHash normalizes casing and whitespace", () => {
  const a = computeContentHash("b0000at7n2", "Great   fit!", "Nice");
  const b = computeContentHash("B0000AT7N2", "great fit!", "nice");
  assert.equal(a, b);
});

test("parseCsvText handles quoted commas and escaped quotes", () => {
  const csv = 'product_id,summary,review,rating\nB001,"Great, comfy","She said ""fits great""",5\n';
  const { headers, records } = parseCsvText(csv);
  assert.deepEqual(headers, ["product_id", "summary", "review", "rating"]);
  assert.equal(records.length, 1);
  assert.equal(records[0].summary, "Great, comfy");
  assert.equal(records[0].review, 'She said "fits great"');
  assert.equal(records[0].rating, "5");
});

test("analyzeAspectsLocally handles negation, contrast, and mixed sentiment", () => {
  const res = analyzeAspectsLocally([
    {
      reviewId: "r1",
      rating: 2,
      review: "The quality is not good, but comfort is great.",
    },
    {
      reviewId: "r2",
      rating: 4,
      review: "Fits great in the waist, however the length runs small.",
    },
  ]);
  const map = Object.fromEntries(res.aspects.map((a) => [a.aspect, a]));
  assert.equal(map.quality.negative, 1);
  assert.equal(map.comfort.positive, 1);
  assert.equal(map.size.mixed, 1);
  assert.ok(res.limitations.length >= 2);
});
