/**
 * Deterministic whole-word contextual aspect analyzer (mirrors ml-service/app/services/aspects.py).
 * Used as an explicitly labelled fallback only when the Python FastAPI ML service is offline.
 */

const ASPECT_KEYWORDS = {
  quality: [
    "quality", "well made", "well-made", "craftsmanship", "construction",
    "stitching", "stitches", "seams", "seam", "zipper", "zippers",
    "defective", "shoddy", "flimsy", "cheaply made", "poorly made",
  ],
  comfort: [
    "comfort", "comfortable", "comfy", "uncomfortable", "soft", "scratchy",
    "itchy", "breathable", "cozy", "cushioned", "stiff", "warm", "pinched",
    "chafing", "all-day",
  ],
  size: [
    "size", "sizes", "sized", "sizing", "true to size", "runs small",
    "runs large", "runs big", "runs tight", "size up", "size down",
    "too small", "too large", "too big", "waist", "length", "inseam", "chart",
  ],
  fit: [
    "fit", "fits", "fitted", "fitting", "tight", "loose", "baggy", "snug",
    "roomy", "flattering", "ill-fitting", "narrow", "wide", "awkward fit",
  ],
  material: [
    "material", "materials", "fabric", "cloth", "denim", "canvas", "cotton",
    "leather", "polyester", "wool", "lining", "lined", "insulation", "thin",
    "thick", "heavyweight", "lightweight", "see through", "see-through",
  ],
  design: [
    "design", "style", "stylish", "look", "looks", "looking", "color",
    "colors", "colour", "cute", "beautiful", "ugly", "boring", "pockets",
    "pocket", "straps", "cut", "appearance", "fashionable",
  ],
  durability: [
    "durable", "durability", "sturdy", "rugged", "last", "lasted", "lasting",
    "long-lasting", "holds up", "held up", "hold up", "wear", "worn",
    "wash", "washed", "washing", "shrink", "shrunk", "shrinking", "shrinkage",
    "fade", "faded", "fading", "rip", "ripped", "ripping", "tear", "tore", "tearing", "fell apart", "break", "broke",
  ],
  price: [
    "price", "prices", "priced", "cost", "value", "worth", "expensive",
    "overpriced", "affordable", "reasonable", "reasonably priced", "bargain",
    "deal", "cheap", "money", "budget",
  ],
  delivery: [
    "delivery", "delivered", "shipping", "shipped", "arrived", "arrival",
    "prompt", "fast shipping", "quick shipping", "late", "delay", "delayed",
    "transit", "return", "returned", "exchange",
  ],
  packaging: [
    "packaging", "packaged", "package", "packed", "box", "bag", "wrapped",
    "wrapping", "presentation", "damaged box", "opened", "missing tag", "tags",
  ],
};

const POSITIVE_WORDS = new Set([
  "great", "good", "excellent", "amazing", "awesome", "love", "loved",
  "perfect", "perfectly", "nice", "comfortable", "comfy", "soft", "warm",
  "durable", "sturdy", "rugged", "flattering", "stylish", "beautiful", "cute",
  "affordable", "reasonable", "bargain", "worth", "fast", "quick", "quickly",
  "prompt", "impressed", "happy", "satisfied", "pleased", "recommend",
  "recommended", "best", "superior", "exceptional", "solid", "well-made",
  "breathable", "cozy", "roomy", "exact", "exactly", "fabulous", "wonderful",
  "substantial", "heavy", "thick", "top-notch", "fashionable", "strong",
  "reliable", "smooth", "ready", "clean", "neat", "intact", "superb",
  "favorite", "favourite", "fantastic", "spot-on", "fine", "decent", "snug",
  "flexible",
]);

const NEGATIVE_WORDS = new Set([
  "bad", "poor", "terrible", "awful", "horrible", "hate", "hated",
  "disappointed", "disappointing", "cheap", "flimsy", "shoddy", "defective",
  "broken", "broke", "ripped", "rip", "tore", "tear", "faded", "fade",
  "shrunk", "shrink", "scratchy", "itchy", "stiff", "uncomfortable", "tight",
  "loose", "baggy", "small", "tiny", "huge", "large", "big", "narrow", "ugly",
  "boring", "expensive", "overpriced", "late", "delayed", "delay", "damaged",
  "missing", "wrong", "stuck", "weak", "hard", "difficult", "annoyed",
  "annoying", "problem", "issue", "issues", "complaint", "return", "returned",
  "refund", "waste", "worthless", "unhappy", "worst", "thin", "awkward",
  "weird", "inconsistent", "off", "short", "long", "drag", "dragging",
  "pinched", "failed", "fail", "prematurely", "sadly", "low", "oddly",
]);

const POSITIVE_PHRASES = [
  /\btrue to size\b/gi,
  /\bwell[- ]made\b/gi,
  /\bholds? up\b/gi,
  /\bheld up\b/gi,
  /\bfits? (?:great|well|perfect(?:ly)?|nicely|just right)\b/gi,
  /\b(?:great|good|perfect) fit\b/gi,
  /\breasonably priced\b/gi,
  /\b(?:well )?worth (?:the|every)\b/gi,
  /\bno (?:shrink|shrinking|shrinkage|fade|fading|color change|wrinkles|issues|problems)\b/gi,
  /\bnever (?:faded?|shrunk|ripped|broke)\b/gi,
  /\bdid(?:n't| not) (?:shrink|fade|rip|tear|stretch)\b/gi,
  /\bnot (?:too )?(?:tight|small|big|large|baggy|thin|stiff|scratchy|expensive|bad)\b/gi,
  /\btop[- ]notch\b/gi,
  /\b(?:good|high|great|excellent) quality\b/gi,
  /\b(?:fast|quick) shipping\b/gi,
  /\b(?:arrived|delivered) quickly\b/gi,
  /\blong[- ]lasting\b/gi,
  /\bvery warm\b/gi,
  /\bjust right\b/gi,
  /\bbetter than\b/gi,
  /\bwell[- ]packed\b/gi,
];

const NEGATIVE_PHRASES = [
  /\bruns? (?:very |a bit |way )?(?:small|large|big|tight|short|long|narrow)\b/gi,
  /\btoo (?:small|large|big|tight|loose|baggy|thin|stiff|short|long|narrow|expensive|high)\b/gi,
  /\bway (?:too )?(?:small|large|big|tight|loose|expensive|high|off)\b/gi,
  /\bnot (?:very |really )?(?:impressed|comfortable|warm|soft|durable|worth|good|great|true to size)\b/gi,
  /\bdid(?:n't| not) fit\b/gi,
  /\bhard to (?:fit|size)\b/gi,
  /\bsizing (?:is|was) (?:a bit |way )?off\b/gi,
  /\bsee[- ]through\b/gi,
  /\bfell apart\b/gi,
  /\bbrok(?:e|en) (?:quickly|fast|easily|already|soon)\b/gi,
  /\bfailed (?:quickly|early|prematurely)\b/gi,
  /\brip(?:ped)? (?:quickly|easily)\b/gi,
  /\b(?:poor(?:ly)?|cheaply) made\b/gi,
  /\b(?:low|poor) quality\b/gi,
  /\bwaste of money\b/gi,
  /\bhad to return\b/gi,
  /\bgets? stuck\b/gi,
  /\bvery cheap\b/gi,
  /\bonly (?:problem|issue|complaint|beef|con|downside)\b/gi,
];

const NEGATION_WORDS = new Set([
  "not", "no", "never", "hardly", "barely", "scarcely", "without", "isn't",
  "wasn't", "aren't", "weren't", "don't", "doesn't", "didn't", "won't",
  "wouldn't", "can't", "cannot", "couldn't", "shouldn't", "neither", "nor",
]);

const ASPECT_RECOMMENDATIONS = {
  quality: "Audit stitching, zipper hardware, and batch-level quality control against customer reports.",
  comfort: "Review fabric softness, seam placement, and inner lining comfort for extended wear.",
  size: "Add detailed garment measurements (waist, length, inseam) and sizing guidance notes to the listing.",
  fit: "Clarify cut silhouette (slim, relaxed, regular) and highlight customer-reported tightness or looseness.",
  material: "Be transparent about fabric weight, thickness, and care instructions to match buyer expectations.",
  design: "Validate pocket depth, strap adjustability, and color accuracy in product photography.",
  durability: "Reinforce high-stress areas and include wash/care instructions to prevent shrinking or fading.",
  price: "Emphasize long-term value and construction benefits, or consider bundle pricing to improve perceived value.",
  delivery: "Streamline fulfillment speed and make exchange workflows clearer for sizing swaps.",
  packaging: "Improve protective packaging and ensure tags and presentation arrive intact.",
};

const LIMITATIONS = [
  "Aspect detection uses whole-word keyword matching across 10 predefined fashion categories; unlisted aspects or slang may be missed.",
  "Clause sentiment relies on heuristic polarity rules, phrase overrides, and negation windows rather than an aspect-specific fine-tuned neural model.",
  "Sarcasm, implicit comparisons, and complex cross-sentence references may be misclassified.",
  "Excerpts and counts reflect actual stored customer reviews only; verify high-stakes decisions against full review text.",
];

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const COMPILED_ASPECTS = Object.fromEntries(
  Object.entries(ASPECT_KEYWORDS).map(([aspect, kws]) => {
    const sorted = [...kws].sort((a, b) => b.length - a.length).map(escapeRegex);
    return [aspect, new RegExp(`(?<!\\w)(${sorted.join("|")})(?!\\w)`, "gi")];
  })
);

function shorten(text, maxLen = 220) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const idx = sliced.lastIndexOf(" ");
  return (idx > 60 ? sliced.slice(0, idx) : sliced) + "…";
}

function scoreClause(clause) {
  let pos = 0;
  let neg = 0;
  const lower = clause.toLowerCase();
  const spans = [];

  for (const re of POSITIVE_PHRASES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(lower)) !== null) {
      pos += 2;
      spans.push([m.index, m.index + m[0].length]);
    }
  }
  for (const re of NEGATIVE_PHRASES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(lower)) !== null) {
      neg += 2;
      spans.push([m.index, m.index + m[0].length]);
    }
  }

  const inSpan = (start, end) => spans.some(([s, e]) => start >= s && end <= e);
  const tokens = [];
  const wordRe = /[a-zA-Z]+(?:'[a-zA-Z]+)?/g;
  let wm;
  while ((wm = wordRe.exec(lower)) !== null) {
    tokens.push({ word: wm[0], start: wm.index, end: wm.index + wm[0].length });
  }

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (inSpan(t.start, t.end)) continue;
    const isPos = POSITIVE_WORDS.has(t.word);
    const isNeg = NEGATIVE_WORDS.has(t.word);
    if (!isPos && !isNeg) continue;
    const negated = tokens
      .slice(Math.max(0, i - 3), i)
      .some((prev) => NEGATION_WORDS.has(prev.word));
    if (isPos) {
      if (negated) neg += 1;
      else pos += 1;
    } else if (isNeg) {
      if (negated) pos += 1;
      else neg += 1;
    }
  }

  return { pos, neg };
}

function classifyClause(clause, fallbackRating) {
  const { pos, neg } = scoreClause(clause);
  if (pos > 0 && neg > 0) {
    if (pos >= neg + 2) return "positive";
    if (neg >= pos + 2) return "negative";
    return "mixed";
  }
  if (pos > 0) return "positive";
  if (neg > 0) return "negative";
  if (fallbackRating >= 4) return "positive";
  if (fallbackRating <= 2) return "negative";
  return "neutral";
}

function analyzeAspectsLocally(reviews, maxExcerptsPerAspect = 3) {
  const buckets = {};
  for (const aspect of Object.keys(ASPECT_KEYWORDS)) {
    buckets[aspect] = {
      aspect,
      mentions: 0,
      positive: 0,
      neutral: 0,
      negative: 0,
      mixed: 0,
      positiveExcerpts: [],
      negativeExcerpts: [],
    };
  }

  let totalAspectMentions = 0;

  for (const r of reviews) {
    const combined = [r.summary || "", r.review || r.text || ""].filter(Boolean).join(" ").trim();
    if (!combined) continue;
    const rating = r.rating;
    const reviewId = r.reviewId || r.review_id || null;
    const perReview = {};

    const sentences = combined.split(/(?<=[.!?])\s+|\n+/);
    for (const sentence of sentences) {
      if (!sentence.trim()) continue;
      const clauses = sentence.split(/\b(?:but|however|although|though|except|yet|whereas|unfortunately|otherwise)\b|;/i);
      for (const clause of clauses) {
        if (!clause.trim()) continue;
        for (const [aspect, re] of Object.entries(COMPILED_ASPECTS)) {
          re.lastIndex = 0;
          const matches = clause.match(re);
          if (!matches) continue;
          const label = classifyClause(clause, rating);
          if (!perReview[aspect]) {
            perReview[aspect] = { labels: new Set(), terms: new Set(), bestPos: null, bestNeg: null };
          }
          perReview[aspect].labels.add(label);
          matches.forEach((m) => perReview[aspect].terms.add(m.toLowerCase()));
          if (label === "positive" && !perReview[aspect].bestPos) {
            perReview[aspect].bestPos = shorten(sentence);
          } else if (label === "negative" && !perReview[aspect].bestNeg) {
            perReview[aspect].bestNeg = shorten(sentence);
          }
        }
      }
    }

    for (const [aspect, info] of Object.entries(perReview)) {
      const b = buckets[aspect];
      let sentiment = "neutral";
      if ((info.labels.has("positive") && info.labels.has("negative")) || info.labels.has("mixed")) {
        sentiment = "mixed";
      } else if (info.labels.has("positive")) {
        sentiment = "positive";
      } else if (info.labels.has("negative")) {
        sentiment = "negative";
      }

      b.mentions += 1;
      b[sentiment] += 1;
      totalAspectMentions += 1;

      if (sentiment === "positive" && info.bestPos && b.positiveExcerpts.length < maxExcerptsPerAspect) {
        b.positiveExcerpts.push({
          reviewId,
          rating,
          sentiment: "positive",
          excerpt: info.bestPos,
          matchedTerms: [...info.terms].slice(0, 4),
        });
      } else if (sentiment === "negative" && info.bestNeg && b.negativeExcerpts.length < maxExcerptsPerAspect) {
        b.negativeExcerpts.push({
          reviewId,
          rating,
          sentiment: "negative",
          excerpt: info.bestNeg,
          matchedTerms: [...info.terms].slice(0, 4),
        });
      }
    }
  }

  const aspects = Object.values(buckets)
    .map((b) => {
      const positiveRatio = b.mentions ? Number((b.positive / b.mentions).toFixed(4)) : 0;
      const negativeRatio = b.mentions ? Number((b.negative / b.mentions).toFixed(4)) : 0;
      const netScore = b.mentions
        ? Number((((b.positive - b.negative) / b.mentions) * 100).toFixed(1))
        : 0;
      const recommendation =
        b.mentions >= 2 && (negativeRatio >= 0.15 || b.negative >= 2)
          ? ASPECT_RECOMMENDATIONS[b.aspect]
          : null;
      return {
        ...b,
        positiveRatio,
        negativeRatio,
        netScore,
        recommendation,
      };
    })
    .sort((a, b) => b.mentions - a.mentions);

  return {
    method: "heuristic_whole_word_contextual",
    engineSource: "backend_heuristic_fallback",
    reviewsAnalyzed: reviews.length,
    totalAspectMentions,
    aspects,
    limitations: LIMITATIONS,
  };
}

module.exports = { analyzeAspectsLocally, ASPECT_KEYWORDS, LIMITATIONS };
