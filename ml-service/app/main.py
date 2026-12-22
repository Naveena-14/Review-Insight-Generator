import logging
import hmac
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.schemas import (
    AdGenerationRequest,
    AdGenerationResponse,
    AspectAnalysisRequest,
    AspectAnalysisResponse,
    BatchSentimentRequest,
    BatchSentimentResponse,
    HealthResponse,
    SentimentPrediction,
    SentimentRequest,
)
from app.services.ad_generator import generate_advertisement
from app.services.aspects import analyze_aspects
from app.services.sentiment import ModelUnavailableError, make_sentiment_service

sentiment_service = make_sentiment_service()

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Load the fine-tuned DistilBERT model once when the service starts."""
    if settings.HOSTED and not settings.ML_SERVICE_TOKEN:
        raise RuntimeError("Hosted ML service requires ML_SERVICE_TOKEN.")
    logger.info("Starting Review Insight ML microservice...")
    sentiment_service.load()
    yield
    logger.info("Shutting down Review Insight ML microservice.")


app = FastAPI(
    title="Review Insight Generator — ML Service",
    description=(
        "FastAPI microservice serving fine-tuned DistilBERT sentiment classification, "
        "contextual fashion aspect analysis, and evidence-grounded ad copy generation."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def protect_hosted_ml(request: Request, call_next):
    if settings.HOSTED and request.url.path != "/ready" and not hmac.compare_digest(request.headers.get("X-ML-Service-Token", ""), settings.ML_SERVICE_TOKEN):
        return JSONResponse(status_code=401, content={"detail": "Authentication required"})
    return await call_next(request)


@app.get("/ready", include_in_schema=False)
def ready():
    return JSONResponse(status_code=200 if sentiment_service.is_loaded else 503, content={"ready": sentiment_service.is_loaded})


@app.get("/health", response_model=HealthResponse, tags=["Health"])
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok" if sentiment_service.is_loaded else "degraded",
        model_loaded=sentiment_service.is_loaded,
        model_path="configured" if settings.HOSTED else sentiment_service.model_path,
        model_name=sentiment_service.model_name,
        device=sentiment_service.device_name,
        max_length=sentiment_service.max_length,
        id2label=sentiment_service.id2label,
        model_error=None if settings.HOSTED else sentiment_service.load_error,
        ad_generation_provider=settings.AD_GENERATION_PROVIDER,
    )


@app.post(
    "/predict/sentiment",
    response_model=SentimentPrediction,
    tags=["Sentiment"],
)
def predict_sentiment(payload: SentimentRequest) -> SentimentPrediction:
    try:
        result = sentiment_service.predict_one(payload.text, payload.summary)
        return SentimentPrediction(**result)
    except ModelUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "MODEL_UNAVAILABLE",
                "message": str(exc),
            },
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_INPUT", "message": str(exc)},
        ) from exc


@app.post(
    "/predict/sentiment/batch",
    response_model=BatchSentimentResponse,
    tags=["Sentiment"],
)
def predict_sentiment_batch(payload: BatchSentimentRequest) -> BatchSentimentResponse:
    try:
        result = sentiment_service.predict_batch(
            [item.model_dump() for item in payload.items]
        )
        return BatchSentimentResponse(**result)
    except ModelUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "MODEL_UNAVAILABLE",
                "message": str(exc),
            },
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_INPUT", "message": str(exc)},
        ) from exc


@app.post(
    "/analyze/aspects",
    response_model=AspectAnalysisResponse,
    tags=["Aspects"],
)
def analyze_review_aspects(payload: AspectAnalysisRequest) -> AspectAnalysisResponse:
    result = analyze_aspects(
        [r.model_dump() for r in payload.reviews],
        max_excerpts_per_aspect=payload.max_excerpts_per_aspect,
    )
    return AspectAnalysisResponse(**result)


@app.post(
    "/generate/ad",
    response_model=AdGenerationResponse,
    tags=["Advertisement"],
)
async def generate_ad(payload: AdGenerationRequest) -> AdGenerationResponse:
    return await generate_advertisement(payload)
