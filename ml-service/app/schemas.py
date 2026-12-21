from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

SentimentLabel = Literal["negative", "neutral", "positive"]
AdTone = Literal["professional", "premium", "friendly", "persuasive"]
AdFormat = Literal["social_caption", "product_description", "short_ad"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str = "review-insight-ml-service"
    model_loaded: bool
    model_path: str
    model_name: Optional[str] = None
    device: Optional[str] = None
    max_length: int
    id2label: Dict[str, str] = Field(default_factory=dict)
    model_error: Optional[str] = None
    ad_generation_provider: str


class SentimentRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    summary: Optional[str] = Field(default=None, max_length=500)


class SentimentPrediction(BaseModel):
    label: SentimentLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
    probabilities: Dict[SentimentLabel, float]
    model_source: Literal["distilbert_local"] = "distilbert_local"
    model_name: str
    latency_ms: float


class BatchSentimentItem(BaseModel):
    id: str = Field(..., min_length=1, max_length=128)
    text: str = Field(..., min_length=1, max_length=10000)
    summary: Optional[str] = Field(default=None, max_length=500)


class BatchSentimentRequest(BaseModel):
    items: List[BatchSentimentItem] = Field(..., min_length=1, max_length=200)


class BatchSentimentResult(BaseModel):
    id: str
    label: SentimentLabel
    confidence: float = Field(..., ge=0.0, le=1.0)
    probabilities: Dict[SentimentLabel, float]


class BatchSentimentResponse(BaseModel):
    model_source: Literal["distilbert_local"] = "distilbert_local"
    model_name: str
    count: int
    total_latency_ms: float
    results: List[BatchSentimentResult]


class AspectReviewInput(BaseModel):
    review_id: Optional[str] = None
    text: str = Field(..., min_length=1, max_length=10000)
    summary: Optional[str] = None
    rating: Optional[int] = Field(default=None, ge=1, le=5)


class AspectAnalysisRequest(BaseModel):
    reviews: List[AspectReviewInput] = Field(..., min_length=1, max_length=2000)
    max_excerpts_per_aspect: int = Field(default=3, ge=1, le=10)


class AspectExcerpt(BaseModel):
    review_id: Optional[str] = None
    rating: Optional[int] = None
    sentiment: Literal["positive", "neutral", "negative", "mixed"]
    excerpt: str
    matched_terms: List[str]


class AspectSummary(BaseModel):
    aspect: str
    mentions: int
    positive: int
    neutral: int
    negative: int
    mixed: int
    positive_ratio: float
    negative_ratio: float
    net_score: float
    positive_excerpts: List[AspectExcerpt]
    negative_excerpts: List[AspectExcerpt]
    recommendation: Optional[str] = None


class AspectAnalysisResponse(BaseModel):
    method: Literal["heuristic_whole_word_contextual"] = (
        "heuristic_whole_word_contextual"
    )
    reviews_analyzed: int
    total_aspect_mentions: int
    aspects: List[AspectSummary]
    limitations: List[str]


class AspectEvidence(BaseModel):
    aspect: str
    positive_mentions: int = Field(..., ge=0)
    total_mentions: int = Field(..., ge=0)
    sample_quotes: List[str] = Field(default_factory=list, max_length=5)


class AdGenerationRequest(BaseModel):
    product_id: str = Field(..., min_length=1, max_length=64)
    tone: AdTone = "professional"
    output_format: AdFormat = "social_caption"
    evidence: List[AspectEvidence] = Field(..., min_length=1, max_length=10)
    review_count: int = Field(..., ge=0)
    average_rating: Optional[float] = Field(default=None, ge=0.0, le=5.0)
    positive_percentage: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class AdGenerationResponse(BaseModel):
    product_id: str
    tone: AdTone
    output_format: AdFormat
    headline: str
    body: str
    call_to_action: str
    full_text: str
    generation_mode: Literal["template_fallback", "llm_generated"]
    provider_label: str
    grounded_aspects: List[str]
    disclaimer: str
