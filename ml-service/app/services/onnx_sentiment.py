"""Optional low-memory runtime for the same fine-tuned DistilBERT weights."""
import hashlib
import json
import logging
import os
import re
import tempfile
import threading
import httpx
from pathlib import Path

from app.config import settings
from app.services.sentiment import DistilBertSentimentService, ModelUnavailableError, EXPECTED_LABELS

logger = logging.getLogger(__name__)

def _sha256(path: Path) -> str:
    result = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            result.update(chunk)
    return result.hexdigest()

def _ensure_model(path: Path) -> None:
    expected = os.getenv("MODEL_ONNX_SHA256", "").lower().strip()
    if expected and not re.fullmatch(r"[0-9a-f]{64}", expected):
        raise ValueError("MODEL_ONNX_SHA256 must be a 64-character SHA-256 digest.")
    if path.is_file():
        if expected and _sha256(path) != expected:
            raise RuntimeError("Local ONNX artifact checksum mismatch.")
        return
    url = os.getenv("MODEL_ONNX_URL", "")
    if not url.startswith("https://") or not expected:
        raise RuntimeError("ONNX artifact missing; configure a trusted HTTPS URL and SHA-256 checksum.")
    token = os.getenv("MODEL_DOWNLOAD_TOKEN", "")
    path.parent.mkdir(parents=True, exist_ok=True)
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
            tmp = Path(f.name)
            size = 0
            with httpx.stream("GET", url, headers=headers, timeout=60, follow_redirects=True) as response:
                response.raise_for_status()
                for chunk in response.iter_bytes(chunk_size=1024 * 1024):
                    size += len(chunk)
                    if size > 200 * 1024 * 1024:
                        raise RuntimeError("ONNX artifact exceeds deployment size limit.")
                    f.write(chunk)
        if _sha256(tmp) != expected:
            raise RuntimeError("Downloaded ONNX artifact checksum mismatch.")
        tmp.replace(path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)

class OnnxSentimentService(DistilBertSentimentService):
    """Uses ONNX Runtime and the exported tokenizer, without torch/transformers."""
    def __init__(self):
        super().__init__()
        self._lock = threading.Lock()

    def load(self):
        if self.is_loaded:
            return
        try:
            import onnxruntime as ort
            from tokenizers import Tokenizer
            model_file = self._model_path / "model_int8.onnx"
            _ensure_model(model_file)
            labels = json.loads((self._model_path / "config.json").read_text(encoding="utf-8"))["id2label"]
            self._id2label = {int(i): label.lower() for i,label in labels.items()}
            if tuple(self._id2label.get(i) for i in range(3)) != EXPECTED_LABELS:
                raise RuntimeError("Unexpected label mapping.")
            tokenizer = Tokenizer.from_file(str(self._model_path / "tokenizer.json"))
            tokenizer.enable_truncation(max_length=self._max_length)
            tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
            options = ort.SessionOptions()
            options.intra_op_num_threads = 1
            options.inter_op_num_threads = 1
            options.enable_cpu_mem_arena = False
            session = ort.InferenceSession(str(model_file), sess_options=options, providers=["CPUExecutionProvider"])
            if {i.name for i in session.get_inputs()} != {"input_ids","attention_mask"}:
                raise RuntimeError("Unexpected ONNX inputs.")
            self._tokenizer = tokenizer
            self._model = session
            self._device = "cpu"
            self._model_name = "distilbert-finetuned (ONNX INT8)"
            self._load_error = None
            logger.info("Quantized DistilBERT model loaded.")
        except Exception as exc:
            self._model = None
            self._tokenizer = None
            self._load_error = f"{type(exc).__name__}: ONNX model unavailable; check artifact, checksum and dependencies."
            logger.error("%s", self._load_error)

    def _run_batch(self, texts):
        if not self.is_loaded:
            raise ModelUnavailableError(self._load_error or "ONNX model is not loaded.")
        import numpy as np
        out = []
        # One inference in flight at a time, preventing concurrent activation-memory spikes.
        with self._lock:
            for start in range(0, len(texts), min(settings.BATCH_SIZE, 4)):
                chunk = texts[start:start + min(settings.BATCH_SIZE, 4)]
                enc = self._tokenizer.encode_batch(chunk)
                feed = {"input_ids":np.asarray([e.ids for e in enc], dtype=np.int64),
                        "attention_mask":np.asarray([e.attention_mask for e in enc], dtype=np.int64)}
                logits = np.asarray(self._model.run(None, feed)[0])
                if logits.shape != (len(chunk), 3) or not np.isfinite(logits).all():
                    raise RuntimeError("Model returned invalid logits.")
                probabilities = np.exp(logits - logits.max(axis=1, keepdims=True))
                probabilities /= probabilities.sum(axis=1, keepdims=True)
                for row in probabilities:
                    scores = {label:round(float(row[i]),6) for i,label in enumerate(EXPECTED_LABELS)}
                    label = EXPECTED_LABELS[int(row.argmax())]
                    out.append((label,scores[label],scores))
        return out
