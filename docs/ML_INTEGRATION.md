# ML Integration Guide

## Model Configuration

The Python FastAPI service (`ml-service/`) loads the local fine-tuned DistilBERT sequence classification model directly from:

```text
ml-service/models/sentiment_model/
├── config.json
├── model.safetensors
├── special_tokens_map.json
├── tokenizer.json
├── tokenizer_config.json
└── vocab.txt
```

Configured via `ml-service/.env`:
- `MODEL_PATH=models/sentiment_model`
- `MAX_LENGTH=256` (matches training config in `data/metrics.json`)
- `DEVICE=cpu` (predictable low memory footprint on 8 GB RAM laptops)
- `BATCH_SIZE=16`

## Startup Lifecycle

`ml-service/app/main.py` uses FastAPI's `lifespan` context manager to call `sentiment_service.load()` **once** when the process starts:
1. Validates `config.json` and `model.safetensors` (or `pytorch_model.bin`).
2. Loads tokenizer and model with `local_files_only=True`.
3. Moves model to configured device and sets `model.eval()`.
4. Uses `torch.inference_mode()` during prediction so no autograd graphs consume RAM.
5. If weights are missing or fail to load, `/health` reports `status: "degraded"` and `model_loaded: false`, while inference endpoints return HTTP `503` with `MODEL_UNAVAILABLE`.

## Label Mapping

Matches `config.json` and `data/dataset_report.json`:
- `0` → `negative` (1–2 star rating baseline)
- `1` → `neutral` (3 star rating baseline)
- `2` → `positive` (4–5 star rating baseline)

## Evaluation Summary (`data/metrics.json`)

Trained on 30,000 product-disjoint reviews with class weights `[3.483, 3.052, 0.419]`, evaluated on 5,000 held-out product-disjoint reviews:
- **Test Accuracy:** `0.8686` (vs majority baseline `0.7950`)
- **Test Macro F1:** `0.7265` (vs majority baseline `0.2953`)
- **Test Weighted F1:** `0.8730`

## Aspect Analysis Methodology

`ml-service/app/services/aspects.py` performs deterministic whole-word regex matching across 10 fashion categories (`quality`, `comfort`, `size`, `fit`, `material`, `design`, `durability`, `price`, `delivery`, `packaging`):
- Splits reviews into sentences and contrast clauses (`but`, `however`, `although`, `except`, `yet`, `;`).
- Applies phrase-level polarity overrides (`true to size`, `runs small`, `did not shrink`, `low quality`, etc.).
- Checks a 3-word lookback negation window (`not`, `never`, `didn't`, `isn't`, etc.).
- Labels aspects mentioning both positive and negative polarity as `mixed`.
- Explicitly returns a `limitations` list in every API response.

## Extensible Advertisement Generation

`ml-service/app/services/ad_generator.py` defaults to `AD_GENERATION_PROVIDER=template`, returning `generation_mode: "template_fallback"` strictly grounded in supplied statistics and positive excerpts. To enable an OpenAI-compatible LLM later, set:

```env
AD_GENERATION_PROVIDER=openai_compatible
AD_LLM_BASE_URL=https://api.openai.com/v1
AD_LLM_API_KEY=<your-key>
AD_LLM_MODEL=gpt-4o-mini
```

If an external LLM call fails, the service gracefully falls back to the labelled template generator.
