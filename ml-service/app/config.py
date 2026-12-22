import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _resolve_model_path(raw_path: str) -> Path:
    candidate = Path(raw_path)
    if candidate.is_absolute():
        return candidate
    return (BASE_DIR / candidate).resolve()


class Settings:
    ML_SERVICE_TOKEN: str = os.getenv("ML_SERVICE_TOKEN", "")
    HOSTED: bool = os.getenv("ML_HOSTED", "false").lower() == "true"
    INFERENCE_ENGINE: str = os.getenv("INFERENCE_ENGINE", "torch").lower()
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "info")

    MODEL_PATH: Path = _resolve_model_path(
        os.getenv("MODEL_PATH", "models/sentiment_model")
    )
    MAX_LENGTH: int = int(os.getenv("MAX_LENGTH", "256"))
    BATCH_SIZE: int = max(1, int(os.getenv("BATCH_SIZE", "16")))
    MAX_BATCH_INPUT: int = max(1, int(os.getenv("MAX_BATCH_INPUT", "200")))
    DEVICE: str = os.getenv("DEVICE", "cpu").lower()

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5000,http://localhost:5173"
        ).split(",")
        if origin.strip()
    ]

    AD_GENERATION_PROVIDER: str = os.getenv(
        "AD_GENERATION_PROVIDER", "template"
    ).lower()
    AD_LLM_API_KEY: str = os.getenv("AD_LLM_API_KEY", "")
    AD_LLM_BASE_URL: str = os.getenv("AD_LLM_BASE_URL", "")
    AD_LLM_MODEL: str = os.getenv("AD_LLM_MODEL", "")


settings = Settings()
