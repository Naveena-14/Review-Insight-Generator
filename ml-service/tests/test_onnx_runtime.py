import hashlib
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from app.services.onnx_sentiment import OnnxSentimentService, _ensure_model


class OnnxRuntimeTests(unittest.TestCase):
    def test_checksum(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "model_int8.onnx"
            path.write_bytes(b"test fixture, not a model")
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            with patch.dict(os.environ, {"MODEL_ONNX_SHA256": digest}):
                _ensure_model(path)
                path.write_bytes(b"wrong content")
                with self.assertRaisesRegex(RuntimeError, "checksum"):
                    _ensure_model(path)

    def test_logits_mapping_and_review_only(self):
        class Encoding:
            ids = [101, 102]
            attention_mask = [1, 1]
        class Tokenizer:
            def encode_batch(self, texts):
                assert texts == ["A good jacket."]
                return [Encoding()]
        class Session:
            def run(self, outputs, inputs):
                assert inputs["input_ids"].shape == (1, 2)
                return [np.array([[0., 1., 5.]])]
        service = OnnxSentimentService()
        service._tokenizer = Tokenizer()
        service._model = Session()
        result = service.predict_one("A good jacket.", "This summary is not an input.")
        self.assertEqual(result["label"], "positive")
        self.assertAlmostEqual(sum(result["probabilities"].values()), 1, places=5)
