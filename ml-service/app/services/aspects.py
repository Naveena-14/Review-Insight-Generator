"""Whole-word contextual aspect sentiment analyzer for fashion/apparel reviews.

This module uses transparent, deterministic heuristics (whole-word matching,
clause splitting on contrast conjunctions, negation window inversion, and
aspect-specific phrases such as "runs small" or "true to size"). It explicitly
reports its limitations in API responses.
"""

import re
from typing import Dict, List, Optional, Tuple

ASPECT_KEYWORDS: Dict[str, List[str]] = {
    "quality": [
        "quality",
        "well made",
        "well-made",
        "craftsmanship",
        "construction",
        "stitching",
        "stitches",
        "seams",
        "seam",
        "zipper",
        "zippers",
        "defective",
        "shoddy",
        "flimsy",
        "cheaply made",
        "poorly made",
    ],
    "comfort": [
        "comfort",
        "comfortable",
        "comfy",
        "uncomfortable",
        "soft",
        "scratchy",
        "itchy",
        "breathable",
        "cozy",
        "cushioned",
        "stiff",
        "warm",
        "pinched",
        "chafing",
        "all-day",
    ],
    "size": [
        "size",
        "sizes",
        "sized",
        "sizing",
        "true to size",
        "runs small",
        "runs large",
        "runs big",
        "runs tight",
        "size up",
        "size down",
        "too small",
        "too large",
        "too big",
        "waist",
        "length",
        "inseam",
        "chart",
    ],
    "fit": [
        "fit",
        "fits",
        "fitted",
        "fitting",
        "tight",
        "loose",
        "baggy",
        "snug",
        "roomy",
        "flattering",
        "ill-fitting",
        "narrow",
        "wide",
        "awkward fit",
    ],
    "material": [
        "material",
        "materials",
        "fabric",
        "cloth",
        "denim",
        "canvas",
        "cotton",
        "leather",
        "polyester",
        "wool",
        "lining",
        "lined",
        "insulation",
        "thin",
        "thick",
        "heavyweight",
        "lightweight",
        "see through",
        "see-through",
    ],
    "design": [
        "design",
        "style",
        "stylish",
        "look",
        "looks",
        "looking",
        "color",
        "colors",
        "colour",
        "cute",
        "beautiful",
        "ugly",
        "boring",
        "pockets",
        "pocket",
        "straps",
        "cut",
        "appearance",
        "fashionable",
    ],
    "durability": [
        "durable",
        "durability",
        "sturdy",
        "rugged",
        "last",
        "lasted",
        "lasting",
        "long-lasting",
        "holds up",
        "held up",
        "hold up",
        "wear",
        "worn",
        "wash",
        "washed",
        "washing",
        "shrink",
        "shrunk",
        "shrinking",
        "shrinkage",
        "fade",
        "faded",
        "fading",
        "rip",
        "ripped",
        "ripping",
        "tear",
        "tore",
        "tearing",
        "fell apart",
        "break",
        "broke",
    ],
    "price": [
        "price",
        "prices",
        "priced",
        "cost",
        "value",
        "worth",
        "expensive",
        "overpriced",
        "affordable",
        "reasonable",
        "reasonably priced",
        "bargain",
        "deal",
        "cheap",
        "money",
        "budget",
    ],
    "delivery": [
        "delivery",
        "delivered",
        "shipping",
        "shipped",
        "arrived",
        "arrival",
        "prompt",
        "fast shipping",
        "quick shipping",
        "late",
        "delay",
        "delayed",
        "transit",
        "return",
        "returned",
        "exchange",
    ],
    "packaging": [
        "packaging",
        "packaged",
        "package",
        "packed",
        "box",
        "bag",
        "wrapped",
        "wrapping",
        "presentation",
        "damaged box",
        "opened",
        "missing tag",
        "tags",
    ],
}

POSITIVE_WORDS = {
    "great", "good", "excellent", "amazing", "awesome", "love", "loved",
    "perfect", "perfectly", "nice", "comfortable", "comfy", "soft", "warm",
    "durable", "sturdy", "rugged", "flattering", "stylish", "beautiful",
    "cute", "affordable", "reasonable", "bargain", "worth", "fast", "quick",
    "quickly", "prompt", "impressed", "happy", "satisfied", "pleased",
    "recommend", "recommended", "best", "superior", "exceptional", "solid",
    "well-made", "breathable", "cozy", "roomy", "exact", "exactly",
    "fabulous", "wonderful", "substantial", "heavy", "thick", "top-notch",
    "fashionable", "strong", "reliable", "smooth", "ready", "clean",
    "neat", "intact", "well-packed", "superb", "favorite", "favourite",
    "fantastic", "spot-on", "fine", "decent", "pleasantly", "holds",
    "snug", "flexible",
}

NEGATIVE_WORDS = {
    "bad", "poor", "terrible", "awful", "horrible", "hate", "hated",
    "disappointed", "disappointing", "cheap", "flimsy", "shoddy",
    "defective", "broken", "broke", "ripped", "rip", "tore", "tear",
    "faded", "fade", "shrunk", "shrink", "scratchy", "itchy", "stiff",
    "uncomfortable", "tight", "loose", "baggy", "small", "tiny", "huge",
    "large", "big", "narrow", "ugly", "boring", "expensive", "overpriced",
    "late", "delayed", "delay", "damaged", "missing", "wrong", "stuck",
    "weak", "hard", "difficult", "annoyed", "annoying", "problem", "issue",
    "issues", "complaint", "return", "returned", "refund", "waste",
    "worthless", "unhappy", "worst", "thin", "awkward", "weird",
    "inconsistent", "off", "short", "long", "drag", "dragging", "pinched",
    "failed", "fail", "prematurely", "sadly", "low", "cartoon", "oddly",
}

# Phrase-level polarity cues override single-word guesses inside a clause
POSITIVE_PHRASES = [
    r"\btrue to size\b",
    r"\bwell made\b",
    r"\bwell-made\b",
    r"\bholds? up\b",
    r"\bheld up\b",
    r"\bfits? (?:great|well|perfect(?:ly)?|nicely|just right)\b",
    r"\bgreat fit\b",
    r"\bgood fit\b",
    r"\bperfect fit\b",
    r"\breasonably priced\b",
    r"\bworth (?:the|every)\b",
    r"\bwell worth\b",
    r"\bno (?:shrink|shrinking|shrinkage|fade|fading|color change|wrinkles|issues|problems)\b",
    r"\bnever (?:faded?|shrunk|ripped|broke)\b",
    r"\bdid(?:n't| not) (?:shrink|fade|rip|tear|stretch)\b",
    r"\bnot (?:too )?(?:tight|small|big|large|baggy|thin|stiff|scratchy|expensive|bad)\b",
    r"\btop notch\b",
    r"\btop-notch\b",
    r"\bgood quality\b",
    r"\bhigh quality\b",
    r"\bgreat quality\b",
    r"\bexcellent quality\b",
    r"\bfast shipping\b",
    r"\bquick shipping\b",
    r"\barrived quickly\b",
    r"\bdelivered quickly\b",
    r"\blong lasting\b",
    r"\blong-lasting\b",
    r"\bvery warm\b",
    r"\bjust right\b",
    r"\bbetter than\b",
    r"\bcan't go wrong\b",
    r"\bcannot go wrong\b",
    r"\bwell packed\b",
    r"\bwell-packed\b",
]

NEGATIVE_PHRASES = [
    r"\bruns? (?:very |a bit |way )?(?:small|large|big|tight|short|long|narrow)\b",
    r"\btoo (?:small|large|big|tight|loose|baggy|thin|stiff|short|long|narrow|expensive|high)\b",
    r"\bway (?:too )?(?:small|large|big|tight|loose|expensive|high|off)\b",
    r"\bnot (?:very |really )?(?:impressed|comfortable|warm|soft|durable|worth|good|great|true to size)\b",
    r"\bdid(?:n't| not| not even) fit\b",
    r"\bhard to (?:fit|size)\b",
    r"\bsizing (?:is|was) (?:a bit |way )?off\b",
    r"\bsee[- ]through\b",
    r"\bfell apart\b",
    r"\bbrok(?:e|en) (?:quickly|fast|easily|already|soon)\b",
    r"\bfailed (?:quickly|early|prematurely)\b",
    r"\brip(?:ped)? (?:quickly|easily)\b",
    r"\bpoor(?:ly)? made\b",
    r"\bcheaply made\b",
    r"\blow quality\b",
    r"\bpoor quality\b",
    r"\bnot (?:as |what )?(?:described|expected|used to be)\b",
    r"\bwaste of money\b",
    r"\bhad to return\b",
    r"\bget stuck\b",
    r"\bgets stuck\b",
    r"\bvery cheap\b",
    r"\bbetter off\b",
    r"\bonly (?:problem|issue|complaint|beef|con|downside)\b",
    r"\bsize (?:up|down)\b",
]

NEGATION_WORDS = {
    "not", "no", "never", "hardly", "barely", "scarcely", "without",
    "isn't", "wasn't", "aren't", "weren't", "don't", "doesn't", "didn't",
    "won't", "wouldn't", "can't", "cannot", "couldn't", "shouldn't",
    "neither", "nor", "isn", "wasn", "didn", "doesn", "don", "won",
}

ASPECT_RECOMMENDATIONS: Dict[str, str] = {
    "quality": "Audit stitching, zipper hardware, and batch-level quality control against customer reports.",
    "comfort": "Review fabric softness, seam placement, and inner lining comfort for extended wear.",
    "size": "Add detailed garment measurements (waist, length, inseam) and sizing guidance notes to the listing.",
    "fit": "Clarify cut silhouette (slim, relaxed, regular) and highlight customer-reported tightness or looseness.",
    "material": "Be transparent about fabric weight, thickness, and care instructions to match buyer expectations.",
    "design": "Validate pocket depth, strap adjustability, and color accuracy in product photography.",
    "durability": "Reinforce high-stress areas and include wash/care instructions to prevent shrinking or fading.",
    "price": "Emphasize long-term value and construction benefits, or consider bundle pricing to improve perceived value.",
    "delivery": "Streamline fulfillment speed and make exchange workflows clearer for sizing swaps.",
    "packaging": "Improve protective packaging and ensure tags and presentation arrive intact.",
}

LIMITATIONS = [
    "Aspect detection uses whole-word keyword matching across 10 predefined fashion categories; unlisted aspects or slang may be missed.",
    "Clause sentiment relies on heuristic polarity rules, phrase overrides, and negation windows rather than an aspect-specific fine-tuned neural model.",
    "Sarcasm, implicit comparisons, and complex cross-sentence references may be misclassified.",
    "Excerpts and counts reflect actual stored customer reviews only; verify high-stakes decisions against full review text.",
]

# Precompile regexes once at module import
_COMPILED_ASPECTS: Dict[str, re.Pattern] = {
    aspect: re.compile(
        r"(?<!\w)(" + "|".join(re.escape(k) for k in sorted(kws, key=len, reverse=True)) + r")(?!\w)",
        re.IGNORECASE,
    )
    for aspect, kws in ASPECT_KEYWORDS.items()
}
_POS_PHRASE_RES = [re.compile(p, re.IGNORECASE) for p in POSITIVE_PHRASES]
_NEG_PHRASE_RES = [re.compile(p, re.IGNORECASE) for p in NEGATIVE_PHRASES]
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+|\n+")
_CLAUSE_SPLIT_RE = re.compile(
    r"\b(?:but|however|although|though|except|yet|whereas|unfortunately|otherwise)\b|;",
    re.IGNORECASE,
)
_WORD_RE = re.compile(r"[a-zA-Z]+(?:'[a-zA-Z]+)?")


def _score_clause(clause: str) -> Tuple[int, int]:
    """Return (positive_score, negative_score) for a short clause."""
    pos_score = 0
    neg_score = 0
    lowered = clause.lower()

    # Phrase-level cues (stronger weight)
    matched_phrase_spans: List[Tuple[int, int]] = []
    for regex in _POS_PHRASE_RES:
        for m in regex.finditer(lowered):
            pos_score += 2
            matched_phrase_spans.append(m.span())
    for regex in _NEG_PHRASE_RES:
        for m in regex.finditer(lowered):
            neg_score += 2
            matched_phrase_spans.append(m.span())

    def _in_phrase(idx_start: int, idx_end: int) -> bool:
        for s, e in matched_phrase_spans:
            if idx_start >= s and idx_end <= e:
                return True
        return False

    tokens = [(m.group(0).lower(), m.start(), m.end()) for m in _WORD_RE.finditer(lowered)]
    for i, (word, start, end) in enumerate(tokens):
        if _in_phrase(start, end):
            continue
        is_pos = word in POSITIVE_WORDS
        is_neg = word in NEGATIVE_WORDS
        if not (is_pos or is_neg):
            continue

        # Check 3-token lookback negation window
        window_start = max(0, i - 3)
        negated = any(tokens[j][0] in NEGATION_WORDS for j in range(window_start, i))

        if is_pos:
            if negated:
                neg_score += 1
            else:
                pos_score += 1
        elif is_neg:
            if negated:
                pos_score += 1
            else:
                neg_score += 1

    return pos_score, neg_score


def _classify_clause(clause: str, fallback_rating: Optional[int]) -> str:
    pos_score, neg_score = _score_clause(clause)
    if pos_score > 0 and neg_score > 0:
        if pos_score >= neg_score + 2:
            return "positive"
        if neg_score >= pos_score + 2:
            return "negative"
        return "mixed"
    if pos_score > 0:
        return "positive"
    if neg_score > 0:
        return "negative"
    if fallback_rating is not None:
        if fallback_rating >= 4:
            return "positive"
        if fallback_rating <= 2:
            return "negative"
    return "neutral"


def _shorten_excerpt(text: str, max_len: int = 220) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 1].rsplit(" ", 1)[0] + "…"


def analyze_aspects(
    reviews: List[dict], max_excerpts_per_aspect: int = 3
) -> dict:
    """Analyze a list of reviews for fashion aspect mentions and sentiment."""
    buckets: Dict[str, dict] = {
        aspect: {
            "aspect": aspect,
            "mentions": 0,
            "positive": 0,
            "neutral": 0,
            "negative": 0,
            "mixed": 0,
            "positive_excerpts": [],
            "negative_excerpts": [],
        }
        for aspect in ASPECT_KEYWORDS
    }

    total_mentions = 0

    for review in reviews:
        raw_text = " ".join(
            part
            for part in [
                (review.get("summary") or "").strip(),
                (review.get("text") or "").strip(),
            ]
            if part
        )
        if not raw_text:
            continue

        rating = review.get("rating")
        review_id = review.get("review_id")
        per_review_aspects: Dict[str, dict] = {}

        sentences = _SENTENCE_SPLIT_RE.split(raw_text)
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
            clauses = _CLAUSE_SPLIT_RE.split(sentence)
            for clause in clauses:
                clause = clause.strip()
                if not clause:
                    continue
                for aspect, pattern in _COMPILED_ASPECTS.items():
                    matches = pattern.findall(clause)
                    if not matches:
                        continue
                    label = _classify_clause(clause, rating)
                    entry = per_review_aspects.setdefault(
                        aspect,
                        {
                            "labels": set(),
                            "terms": [],
                            "best_pos": None,
                            "best_neg": None,
                        },
                    )
                    entry["labels"].add(label)
                    for m in matches:
                        low = m.lower()
                        if low not in entry["terms"]:
                            entry["terms"].append(low)
                    if label == "positive" and entry["best_pos"] is None:
                        entry["best_pos"] = _shorten_excerpt(sentence)
                    elif label == "negative" and entry["best_neg"] is None:
                        entry["best_neg"] = _shorten_excerpt(sentence)

        for aspect, info in per_review_aspects.items():
            bucket = buckets[aspect]
            labels = info["labels"]
            if ("positive" in labels and "negative" in labels) or "mixed" in labels:
                final_sentiment = "mixed"
            elif "positive" in labels:
                final_sentiment = "positive"
            elif "negative" in labels:
                final_sentiment = "negative"
            else:
                final_sentiment = "neutral"

            bucket["mentions"] += 1
            bucket[final_sentiment] += 1
            total_mentions += 1

            if (
                final_sentiment == "positive"
                and info["best_pos"]
                and len(bucket["positive_excerpts"]) < max_excerpts_per_aspect
            ):
                bucket["positive_excerpts"].append(
                    {
                        "review_id": review_id,
                        "rating": rating,
                        "sentiment": "positive",
                        "excerpt": info["best_pos"],
                        "matched_terms": info["terms"][:4],
                    }
                )
            elif (
                final_sentiment == "negative"
                and info["best_neg"]
                and len(bucket["negative_excerpts"]) < max_excerpts_per_aspect
            ):
                bucket["negative_excerpts"].append(
                    {
                        "review_id": review_id,
                        "rating": rating,
                        "sentiment": "negative",
                        "excerpt": info["best_neg"],
                        "matched_terms": info["terms"][:4],
                    }
                )

    summaries = []
    for aspect, b in buckets.items():
        mentions = b["mentions"]
        pos_ratio = round((b["positive"] / mentions), 4) if mentions else 0.0
        neg_ratio = round((b["negative"] / mentions), 4) if mentions else 0.0
        net_score = (
            round(((b["positive"] - b["negative"]) / mentions) * 100, 1)
            if mentions
            else 0.0
        )
        recommendation = None
        if mentions >= 2 and (neg_ratio >= 0.15 or b["negative"] >= 2):
            recommendation = ASPECT_RECOMMENDATIONS.get(aspect)

        summaries.append(
            {
                "aspect": aspect,
                "mentions": mentions,
                "positive": b["positive"],
                "neutral": b["neutral"],
                "negative": b["negative"],
                "mixed": b["mixed"],
                "positive_ratio": pos_ratio,
                "negative_ratio": neg_ratio,
                "net_score": net_score,
                "positive_excerpts": b["positive_excerpts"],
                "negative_excerpts": b["negative_excerpts"],
                "recommendation": recommendation,
            }
        )

    summaries.sort(key=lambda item: item["mentions"], reverse=True)

    return {
        "method": "heuristic_whole_word_contextual",
        "reviews_analyzed": len(reviews),
        "total_aspect_mentions": total_mentions,
        "aspects": summaries,
        "limitations": LIMITATIONS,
    }
