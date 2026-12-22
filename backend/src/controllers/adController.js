const env = require("../config/env");
const { z } = require("zod");
const Advertisement = require("../models/Advertisement");
const Product = require("../models/Product");
const { getOrComputeAspects } = require("../services/aspectService");
const { generateAdViaMl } = require("../services/mlClient");

const generateAdSchema = z.object({
  productId: z.string().trim().min(2).max(64),
  tone: z.enum(["professional", "premium", "friendly", "persuasive"]),
  outputFormat: z.enum(["social_caption", "product_description", "short_ad"]),
  selectedAspects: z.array(z.string()).optional(),
});

const saveAdSchema = z.object({
  productId: z.string().trim().min(2).max(64),
  tone: z.enum(["professional", "premium", "friendly", "persuasive"]),
  outputFormat: z.enum(["social_caption", "product_description", "short_ad"]),
  headline: z.string().trim().min(1).max(400),
  body: z.string().trim().min(1).max(4000),
  callToAction: z.string().trim().max(400).optional().default(""),
  fullText: z.string().trim().min(1).max(5000),
  groundedAspects: z.array(z.string()).optional().default([]),
  evidenceSnapshot: z
    .object({
      reviewCount: z.number().optional(),
      averageRating: z.number().nullable().optional(),
      positivePercentage: z.number().nullable().optional(),
      aspects: z
        .array(
          z.object({
            aspect: z.string(),
            positiveMentions: z.number(),
            totalMentions: z.number(),
          })
        )
        .optional(),
    })
    .optional(),
  generationMode: z.enum(["template_fallback", "llm_generated"]).optional(),
  providerLabel: z.string().optional(),
  isEdited: z.boolean().optional(),
});

const updateAdSchema = z.object({
  headline: z.string().trim().min(1).max(400).optional(),
  body: z.string().trim().min(1).max(4000).optional(),
  callToAction: z.string().trim().max(400).optional(),
  fullText: z.string().trim().min(1).max(5000).optional(),
});

function localTemplateFallback({
  productId,
  tone,
  outputFormat,
  evidence,
  reviewCount,
  averageRating,
  positivePercentage,
}) {
  const ranked = [...evidence].sort((a, b) => b.positive_mentions - a.positive_mentions);
  const top = ranked.filter((e) => e.positive_mentions > 0).slice(0, 3);
  const chosen = top.length ? top : ranked.slice(0, 2);
  const names = chosen.map((e) => e.aspect);

  const listText =
    names.length === 1
      ? names[0]
      : names.length === 2
        ? `${names[0]} and ${names[1]}`
        : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;

  const statsParts = [];
  if (reviewCount > 0) statsParts.push(`${reviewCount.toLocaleString()} customer reviews`);
  if (averageRating != null) statsParts.push(`${averageRating.toFixed(1)}/5 average rating`);
  if (positivePercentage != null)
    statsParts.push(`${positivePercentage.toFixed(0)}% positive rating-derived sentiment`);
  const statsLine = statsParts.join(" | ") || "Verified customer feedback";

  const quote = chosen.find((e) => e.sample_quotes?.length)?.sample_quotes[0] || "";
  const quoteLine = quote ? `Customer excerpt: "${quote}"` : "";

  const headers = {
    professional: `Consistently recognized for ${listText} (ASIN ${productId})`,
    premium: `Defined by ${listText} — backed by customer reviews (ASIN ${productId})`,
    friendly: `See why reviewers highlight the ${listText} on ASIN ${productId}`,
    persuasive: `Real buyer evidence for ${listText} — explore ASIN ${productId}`,
  };
  const intros = {
    professional: `Based on ${statsLine}, buyers frequently cite ${listText} as key strengths.`,
    premium: `Informed by ${statsLine}, customer feedback elevates ${listText} as defining highlights.`,
    friendly: `Shoppers have shared real feedback (${statsLine}) and repeatedly appreciate the ${listText}.`,
    persuasive: `Let verified customer evidence guide your choice: ${statsLine}, led by praise for ${listText}.`,
  };
  const ctas = {
    professional: `Review the complete customer feedback summary for ASIN ${productId}.`,
    premium: `Discover the details behind ASIN ${productId}.`,
    friendly: `Check out ASIN ${productId} and see what other shoppers noticed!`,
    persuasive: `Inspect ASIN ${productId} and its verified reviews today.`,
  };

  const headline = headers[tone];
  const callToAction = ctas[tone];
  let body = "";
  let fullText = "";

  if (outputFormat === "product_description") {
    const bullets = chosen
      .map((e) => `- ${e.aspect.charAt(0).toUpperCase() + e.aspect.slice(1)}: ${e.positive_mentions} positive of ${e.total_mentions} mentions`)
      .join("\n");
    body = [intros[tone], "", "Highlighted Customer Strengths:", bullets, quoteLine ? `\n${quoteLine}` : ""]
      .filter(Boolean)
      .join("\n")
      .trim();
    fullText = `${headline}\n\n${body}\n\n${callToAction}`;
  } else if (outputFormat === "short_ad") {
    const pair = names.slice(0, 2).join(" & ");
    body = `Praised for ${pair}. ${averageRating != null ? `${averageRating.toFixed(1)}/5 across ` : ""}${reviewCount.toLocaleString()} reviews.${quoteLine && (tone === "premium" || tone === "friendly") ? ` ${quoteLine}` : ""}`;
    fullText = `${headline}\n${body}\n${callToAction}`;
  } else {
    body = [intros[tone], quoteLine ? `\n${quoteLine}` : ""].filter(Boolean).join("\n").trim();
    fullText = `${headline}\n\n${body}\n\n${callToAction}`;
  }

  return {
    productId,
    tone,
    outputFormat,
    headline,
    body,
    callToAction,
    fullText,
    groundedAspects: names,
    generationMode: "template_fallback",
    providerLabel: "Template-based grounded fallback (ML service offline)",
    disclaimer:
      "Copy is grounded solely in stored review statistics and verified positive aspect mentions for this ASIN. Review before publishing.",
  };
}

async function getProductEvidence(req, res, next) {
  try {
    const productId = String(req.params.productId || "").trim();
    const product = await Product.findOne({ productId }).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        error: "PRODUCT_NOT_FOUND",
        message: `Product '${productId}' not found.`,
      });
    }

    const aspectAnalysis = await getOrComputeAspects({
      productId,
      persist: true,
      useMlService: false,
      sampleLimit: 1500,
      maxExcerpts: 3,
    });

    const positiveAspects = aspectAnalysis.aspects
      .filter((a) => a.positive > 0)
      .sort((a, b) => b.positive - a.positive);

    const posPct = product.reviewCount
      ? Number(((product.ratingSentimentCounts.positive / product.reviewCount) * 100).toFixed(1))
      : 0;

    res.json({
      success: true,
      data: {
        productId: product.productId,
        reviewCount: product.reviewCount,
        averageRating: Number(product.averageRating.toFixed(2)),
        positivePercentage: posPct,
        positiveAspects,
        limitations: aspectAnalysis.limitations,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function generateAd(req, res, next) {
  try {
    const { productId, tone, outputFormat, selectedAspects } = req.body;
    const product = await Product.findOne({ productId }).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        error: "PRODUCT_NOT_FOUND",
        message: `Product '${productId}' not found.`,
      });
    }

    const aspectAnalysis = await getOrComputeAspects({
      productId,
      persist: true,
      useMlService: false,
      sampleLimit: 1500,
      maxExcerpts: 3,
    });

    let candidates = aspectAnalysis.aspects.filter((a) => a.positive > 0);
    if (Array.isArray(selectedAspects) && selectedAspects.length > 0) {
      const allowed = new Set(selectedAspects.map((s) => s.toLowerCase()));
      const filtered = candidates.filter((a) => allowed.has(a.aspect.toLowerCase()));
      if (filtered.length > 0) candidates = filtered;
    }

    if (candidates.length === 0) {
      return res.status(422).json({
        success: false,
        error: "INSUFFICIENT_POSITIVE_EVIDENCE",
        message:
          "No positive aspect mentions were found for this product. Advertisements require evidence-backed positive feedback.",
      });
    }

    const evidence = candidates
      .sort((a, b) => b.positive - a.positive)
      .slice(0, 5)
      .map((a) => ({
        aspect: a.aspect,
        positive_mentions: a.positive,
        total_mentions: a.mentions,
        sample_quotes: env.publicDemo ? [] : (a.positiveExcerpts || []).map((e) => e.excerpt).slice(0, 2),
      }));

    const positivePercentage = product.reviewCount
      ? Number(((product.ratingSentimentCounts.positive / product.reviewCount) * 100).toFixed(1))
      : 0;

    let draft;
    try {
      const mlAd = await generateAdViaMl({
        product_id: product.productId,
        tone,
        output_format: outputFormat,
        evidence,
        review_count: product.reviewCount,
        average_rating: Number(product.averageRating.toFixed(2)),
        positive_percentage: positivePercentage,
      });
      draft = {
        productId: mlAd.product_id,
        tone: mlAd.tone,
        outputFormat: mlAd.output_format,
        headline: mlAd.headline,
        body: mlAd.body,
        callToAction: mlAd.call_to_action,
        fullText: mlAd.full_text,
        groundedAspects: mlAd.grounded_aspects,
        generationMode: mlAd.generation_mode,
        providerLabel: mlAd.provider_label,
        disclaimer: mlAd.disclaimer,
      };
    } catch {
      draft = localTemplateFallback({
        productId: product.productId,
        tone,
        outputFormat,
        evidence,
        reviewCount: product.reviewCount,
        averageRating: Number(product.averageRating.toFixed(2)),
        positivePercentage,
      });
    }

    draft.evidenceSnapshot = {
      reviewCount: product.reviewCount,
      averageRating: Number(product.averageRating.toFixed(2)),
      positivePercentage,
      aspects: evidence.map((e) => ({
        aspect: e.aspect,
        positiveMentions: e.positive_mentions,
        totalMentions: e.total_mentions,
      })),
    };

    res.json({ success: true, data: draft });
  } catch (err) {
    next(err);
  }
}

async function listAds(req, res, next) {
  try {
    if (env.publicDemo) return res.json({ success: true, data: [] });
    const filter = {};
    if (req.query.productId) {
      filter.productId = String(req.query.productId).trim();
    }
    const ads = await Advertisement.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: ads });
  } catch (err) {
    next(err);
  }
}

async function saveAd(req, res, next) {
  try {
    const doc = await Advertisement.create(req.body);
    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

async function updateAd(req, res, next) {
  try {
    const doc = await Advertisement.findByIdAndUpdate(
      req.params.id,
      { $set: { ...req.body, isEdited: true } },
      { new: true, runValidators: true }
    );
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: "AD_NOT_FOUND",
        message: "Saved advertisement not found.",
      });
    }
    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
}

async function deleteAd(req, res, next) {
  try {
    const doc = await Advertisement.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({
        success: false,
        error: "AD_NOT_FOUND",
        message: "Saved advertisement not found.",
      });
    }
    res.json({ success: true, message: "Advertisement deleted.", data: { id: req.params.id } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  generateAdSchema,
  saveAdSchema,
  updateAdSchema,
  getProductEvidence,
  generateAd,
  listAds,
  saveAd,
  updateAd,
  deleteAd,
};
