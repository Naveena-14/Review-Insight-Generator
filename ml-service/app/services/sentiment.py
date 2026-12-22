import logging
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from app.config import settings

logger = logging.getLogger(__name__)

EXPECTED_LABELS = ("negative", "neutral", "positive")


class ModelUnavailableError(RuntimeError):
    """Raised when inference is requested while the DistilBERT model is not loaded."""


class DistilBertSentimentService:
    """Loads the fine-tuned DistilBERT model once at startup and serves predictions."""

    def __init__(self) -> None:
        self._model = None
        self._tokenizer = None
        self._torch = None
        self._device = None
        self._id2label: Dict[int, str] = {}
        self._model_name: Optional[str] = None
        self._model_path: Path = settings.MODEL_PATH
        self._max_length: int = settings.MAX_LENGTH
        self._load_error: Optional[str] = None

    @property
    def is_loaded(self) -> bool:
        return self._model is not None and self._tokenizer is not None

    @property
    def load_error(self) -> Optional[str]:
        return self._load_error

    @property
    def model_path(self) -> str:
        return str(self._model_path)

    @property
    def model_name(self) -> Optional[str]:
        return self._model_name

    @property
    def device_name(self) -> Optional[str]:
        return str(self._device) if self._device is not None else None

    @property
    def max_length(self) -> int:
        return self._max_length

    @property
    def id2label(self) -> Dict[str, str]:
        return {str(k): v for k, v in self._id2label.items()}

    def _validate_model_directory(self) -> None:
        if not self._model_path.exists():
            raise FileNotFoundError(
                f"Model directory not found at '{self._model_path}'. "
                "Place the fine-tuned DistilBERT files there or set MODEL_PATH."
            )
        config_file = self._model_path / "config.json"
        if not config_file.exists():
            raise FileNotFoundError(
                f"Missing config.json in '{self._model_path}'."
            )
        has_weights = any(
            (self._model_path / fname).exists()
            for fname in ("model.safetensors", "pytorch_model.bin")
        )
        if not has_weights:
            raise FileNotFoundError(
                f"Missing model weights (model.safetensors or pytorch_model.bin) in '{self._model_path}'."
            )

    def load(self) -> None:
        """Load tokenizer and model weights into memory once."""
        if self.is_loaded:
            return

        self._load_error = None
        try:
            self._validate_model_directory()
            import torch
            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            if settings.DEVICE == "auto":
                device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
            elif settings.DEVICE == "cuda" and torch.cuda.is_available():
                device = torch.device("cuda")
            else:
                device = torch.device("cpu")

            start = time.perf_counter()
            logger.info(
                "Loading fine-tuned DistilBERT model from %s on device=%s",
                self._model_path,
                device,
            )

            tokenizer = AutoTokenizer.from_pretrained(
                str(self._model_path), local_files_only=True
            )
            model = AutoModelForSequenceClassification.from_pretrained(
                str(self._model_path), local_files_only=True
            )
            model.to(device)
            model.eval()

            raw_id2label = getattr(model.config, "id2label", None) or {}
            parsed_map: Dict[int, str] = {}
            for k, v in raw_id2label.items():
                parsed_map[int(k)] = str(v).lower().strip()
            if not parsed_map:
                parsed_map = {0: "negative", 1: "neutral", 2: "positive"}

            self._torch = torch
            self._device = device
            self._tokenizer = tokenizer
            self._model = model
            self._id2label = parsed_map
            self._model_name = f"distilbert-finetuned ({self._model_path.name})"

            elapsed_ms = (time.perf_counter() - start) * 1000
            logger.info(
                "Model loaded successfully in %.1f ms (labels=%s)",
                elapsed_ms,
                self._id2label,
            )
        except Exception as exc:
            self._model = None
            self._tokenizer = None
            self._load_error = f"{type(exc).__name__}: {exc}"
            logger.exception("Failed to load sentiment model: %s", self._load_error)

    def _prepare_text(self, text: str, summary: Optional[str] = None) -> str:
        clean_text = (text or "").strip()
        # The training and evaluation notebook used review text alone.
        return clean_text

    def _run_batch(self, texts: List[str]) -> List[Tuple[str, float, Dict[str, float]]]:
        if not self.is_loaded or self._torch is None:
            raise ModelUnavailableError(
                self._load_error
                or "Sentiment model is not loaded. Verify ml-service/models/sentiment_model."
            )

        torch = self._torch
        outputs: List[Tuple[str, float, Dict[str, float]]] = []
        batch_size = settings.BATCH_SIZE

        with torch.inference_mode():
            for i in range(0, len(texts), batch_size):
                chunk = texts[i : i + batch_size]
                encoded = self._tokenizer(
                    chunk,
                    padding=True,
                    truncation=True,
                    max_length=self._max_length,
                    return_tensors="pt",
                )
                encoded = {k: v.to(self._device) for k, v in encoded.items()}
                logits = self._model(**encoded).logits
                probs_tensor = torch.softmax(logits, dim=-1).cpu()

                for row in probs_tensor:
                    row_list = row.tolist()
                    prob_dict: Dict[str, float] = {lbl: 0.0 for lbl in EXPECTED_LABELS}
                    for idx, val in enumerate(row_list):
                        lbl = self._id2label.get(idx, str(idx))
                        if lbl in prob_dict:
                            prob_dict[lbl] = round(float(val), 6)

                    pred_idx = int(row.argmax().item())
                    pred_label = self._id2label.get(pred_idx, "neutral")
                    if pred_label not in EXPECTED_LABELS:
                        pred_label = max(prob_dict, key=prob_dict.get)
                    confidence = round(float(prob_dict[pred_label]), 6)
                    outputs.append((pred_label, confidence, prob_dict))

        return outputs

    def predict_one(self, text: str, summary: Optional[str] = None) -> dict:
        prepared = self._prepare_text(text, summary)
        if not prepared:
            raise ValueError("Review text cannot be empty.")

        start = time.perf_counter()
        label, confidence, probabilities = self._run_batch([prepared])[0]
        latency_ms = round((time.perf_counter() - start) * 1000, 2)

        return {
            "label": label,
            "confidence": confidence,
            "probabilities": probabilities,
            "model_source": "distilbert_local",
            "model_name": self._model_name or "distilbert-finetuned",
            "latency_ms": latency_ms,
        }

    def predict_batch(self, items: List[dict]) -> dict:
        if len(items) > settings.MAX_BATCH_INPUT:
            raise ValueError(
                f"Batch exceeds maximum allowed size of {settings.MAX_BATCH_INPUT} items."
            )
        prepared_texts = [
            self._prepare_text(item["text"], item.get("summary")) for item in items
        ]

        start = time.perf_counter()
        preds = self._run_batch(prepared_texts)
        total_latency_ms = round((time.perf_counter() - start) * 1000, 2)

        results = []
        for item, (label, confidence, probabilities) in zip(items, preds):
            results.append(
                {
                    "id": item["id"],
                    "label": label,
                    "confidence": confidence,
                    "probabilities": probabilities,
                }
            )

        return {
            "model_source": "distilbert_local",
            "model_name": self._model_name or "distilbert-finetuned",
            "count": len(results),
            "total_latency_ms": total_latency_ms,
            "results": results,
        }


def make_sentiment_service():
    if settings.INFERENCE_ENGINE == "onnx":
        from app.services.onnx_sentiment import OnnxSentimentService
        return OnnxSentimentService()
    if settings.INFERENCE_ENGINE != "torch":
        raise ValueError("INFERENCE_ENGINE must be torch or onnx.")
    return DistilBertSentimentService()
