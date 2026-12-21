"""Extensible advertisement generation service grounded in verified customer feedback.

Defaults to an explicitly labelled template-based fallback that strictly references
supplied evidence (positive aspect counts, actual review statistics, and optional
real customer quotes). Never invents product names, specs, discounts, or claims.
"""

import json
import logging
from typing import List
import httpx

from app.config import settings
from app.schemas import AdGenerationRequest, AdGenerationResponse

logger = logging.getLogger(__name__)

DISCLAIMER = (
    "Copy is grounded solely in supplied review statistics and verified positive aspect mentions "
    "for this ASIN. Review before publishing."
)


def _format_aspect_list(aspects: List[str]) -> str:
    cleaned = [a.strip().lower() for a in aspects if a.strip()]
    if not cleaned:
        return "customer-rated strengths"
    if len(cleaned) == 1:
        return cleaned[0]
    if len(cleaned) == 2:
        return f"{cleaned[0]} and {cleaned[1]}"
    return ", ".join(cleaned[:-1]) + f", and {cleaned[-1]}"


def _build_template_ad(req: AdGenerationRequest) -> AdGenerationResponse:
    # Sort strictly by positive_mentions descending
    ranked = sorted(
        req.evidence, key=lambda e: e.positive_mentions, reverse=True
    )
    top_evidence = [e for e in ranked if e.positive_mentions > 0][:3]
    if not top_evidence:
        top_evidence = ranked[:2]

    aspect_names = [e.aspect for e in top_evidence]
    aspect_phrase = _format_aspect_list(aspect_names)

    stats_parts = []
    if req.review_count > 0:
        stats_parts.append(f"{req.review_count:,} customer reviews")
    if req.average_rating is not None:
        stats_parts.append(f"{req.average_rating:.1f}/5 average rating")
    if req.positive_percentage is not None:
        stats_parts.append(f"{req.positive_percentage:.0f}% positive rating-derived sentiment")
    stats_line = " | ".join(stats_parts) if stats_parts else "Verified customer feedback"

    evidence_bullets = [
        f"- {e.aspect.capitalize()}: {e.positive_mentions} positive of {e.total_mentions} mentions"
        for e in top_evidence
    ]

    sample_quote = ""
    for e in top_evidence:
        if e.sample_quotes:
            q = e.sample_quotes[0].strip()
            if q:
                sample_quote = f'Customer excerpt: "{q}"'
                break

    tone_headers = {
        "professional": f"Consistently recognized for {aspect_phrase} (ASIN {req.product_id})",
        "premium": f"Crafted around {aspect_phrase} — validated by buyers (ASIN {req.product_id})",
        "friendly": f"See why reviewers highlight the {aspect_phrase} on ASIN {req.product_id}",
        "persuasive": f"Backed by real feedback for {aspect_phrase} — explore ASIN {req.product_id}",
    }

    tone_intros = {
        "professional": f"Based on {stats_line}, buyers frequently cite {aspect_phrase} as key strengths.",
        "premium": f"Informed by {stats_line}, customer feedback elevates {aspect_phrase} as defining highlights.",
        "friendly": f"Real shoppers have shared their thoughts ({stats_line}) and keep coming back to its {aspect_phrase}.",
        "persuasive": f"When choosing your next piece, customer evidence matters: {stats_line}, with standout praise for {aspect_phrase}.",
    }

    tone_ctas = {
        "professional": f"Review the full customer feedback summary for ASIN {req.product_id}.",
        "premium": f"Discover the details behind ASIN {req.product_id}.",
        "friendly": f"Check out ASIN {req.product_id} and see what other shoppers noticed!",
        "persuasive": f"Make an informed choice — inspect ASIN {req.product_id} today.",
    }

    headline = tone_headers[req.tone]
    intro = tone_intros[req.tone]
    cta = tone_ctas[req.tone]

    if req.output_format == "social_caption":
        parts = [headline, "", intro]
        if sample_quote:
            parts.extend(["", sample_quote])
        parts.extend(["", cta])
        body = "\n".join(parts[2:-1]).strip()
        full_text = "\n".join(parts).strip()
    elif req.output_format == "product_description":
        bullet_block = "\n".join(evidence_bullets)
        parts = [intro, "", "Highlighted Customer Strengths:", bullet_block]
        if sample_quote:
            parts.extend(["", sample_quote])
        body = "\n".join(parts).strip()
        full_text = f"{headline}\n\n{body}\n\n{cta}"
    else:  # short_ad
        top_pair = _format_aspect_list(aspect_names[:2])
        short_stats = (
            f"{req.average_rating:.1f}/5 across {req.review_count:,} reviews."
            if req.average_rating is not None and req.review_count > 0
            else f"{req.review_count:,} verified reviews."
        )
        body = f"Praised for {top_pair}. {short_stats}"
        if sample_quote and req.tone in ("premium", "friendly"):
            body = f"{body} {sample_quote}"
        full_text = f"{headline}\n{body}\n{cta}"

    return AdGenerationResponse(
        product_id=req.product_id,
        tone=req.tone,
        output_format=req.output_format,
        headline=headline,
        body=body,
        call_to_action=cta,
        full_text=full_text,
        generation_mode="template_fallback",
        provider_label="Template-based grounded fallback (no external LLM configured)",
        grounded_aspects=aspect_names,
        disclaimer=DISCLAIMER,
    )


async def _try_openai_compatible_llm(
    req: AdGenerationRequest,
) -> AdGenerationResponse:
    """Optional hook for any OpenAI-compatible chat completions endpoint."""
    endpoint = settings.AD_LLM_BASE_URL.rstrip("/") + "/chat/completions"
    evidence_summary = [
        {
            "aspect": e.aspect,
            "positive_mentions": e.positive_mentions,
            "total_mentions": e.total_mentions,
            "sample_quotes": e.sample_quotes[:2],
        }
        for e in req.evidence
    ]
    system_prompt = (
        "You are an honest e-commerce copywriter. Write marketing copy using ONLY "
        "the provided review statistics, ASIN, and positive aspect evidence. "
        "Do NOT invent product names, materials, discounts, warranties, or claims. "
        'Return strict JSON with keys: "headline", "body", "call_to_action".'
    )
    user_prompt = json.dumps(
        {
            "product_id": req.product_id,
            "tone": req.tone,
            "output_format": req.output_format,
            "review_count": req.review_count,
            "average_rating": req.average_rating,
            "positive_percentage": req.positive_percentage,
            "evidence": evidence_summary,
        }
    )

    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(
            endpoint,
            headers={
                "Authorization": f"Bearer {settings.AD_LLM_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.AD_LLM_MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.4,
            },
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)

    headline = str(parsed["headline"]).strip()
    body = str(parsed["body"]).strip()
    cta = str(parsed["call_to_action"]).strip()
    return AdGenerationResponse(
        product_id=req.product_id,
        tone=req.tone,
        output_format=req.output_format,
        headline=headline,
        body=body,
        call_to_action=cta,
        full_text=f"{headline}\n\n{body}\n\n{cta}",
        generation_mode="llm_generated",
        provider_label=f"External LLM ({settings.AD_LLM_MODEL})",
        grounded_aspects=[e.aspect for e in req.evidence[:3]],
        disclaimer=DISCLAIMER,
    )


async def generate_advertisement(req: AdGenerationRequest) -> AdGenerationResponse:
    use_llm = (
        settings.AD_GENERATION_PROVIDER == "openai_compatible"
        and settings.AD_LLM_API_KEY
        and settings.AD_LLM_BASE_URL
        and settings.AD_LLM_MODEL
    )
    if use_llm:
        try:
            return await _try_openai_compatible_llm(req)
        except Exception as exc:
            logger.warning(
                "LLM ad generation failed (%s); falling back to template mode.", exc
            )
    return _build_template_ad(req)
