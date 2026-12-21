# Architecture Overview

```text
┌─────────────────────┐      HTTP / JSON       ┌─────────────────────┐      HTTP / JSON       ┌──────────────────────┐
│   React + Vite      │ ─────────────────────► │   Express.js API    │ ─────────────────────► │   Python FastAPI     │
│   Tailwind + Charts │ ◄───────────────────── │   Node.js (5000)    │ ◄───────────────────── │   ML Service (8000)  │
└─────────────────────┘                        └──────────┬──────────┘                        └──────────┬───────────┘
                                                          │ Mongoose                                     │ Startup load
                                                          ▼                                              ▼
                                               ┌─────────────────────┐                        ┌──────────────────────┐
                                               │   MongoDB Atlas     │                        │  Fine-tuned Local    │
                                               │  - products         │                        │  DistilBERT Model    │
                                               │  - reviews          │                        │  (safetensors, CPU)  │
                                               │  - aspectanalyses   │                        │  + Aspect Heuristic  │
                                               │  - advertisements   │                        │  + Ad Generator      │
                                               └─────────────────────┘                        └──────────────────────┘
```

## Separation of Concerns

1. **Frontend (`frontend/`)**
   - Stateless presentation layer using React Router v6, ThemeContext, ToastContext, and a centralized API client (`src/services/api.js`).
   - Vite dev server proxies `/api` to `http://localhost:5000`.
   - Zero hardcoded analytics or mock datasets.

2. **Backend (`backend/`)**
   - Modular Express architecture: `routes → controllers → services → models`.
   - Security middleware: `helmet`, strict `cors`, `express-rate-limit`, custom NoSQL operator sanitization, and `zod` input validation.
   - Graceful degradation: If `MONGODB_URI` is missing or the ML service is offline, the API returns structured `503` errors rather than crashing or faking responses.

3. **Database (MongoDB Atlas via Mongoose)**
   - `Product`: Materialized per-ASIN stats (`reviewCount`, `averageRating`, rating distribution, rating-derived & ML sentiment counts) recomputed after dataset imports, CRUD mutations, CSV imports, and ML predictions.
   - `Review`: Preserves original fields (`reviewId`, `productId`, `review`, `summary`, `rating`, `ratingSentiment`, `label`, `reviewDate`, `helpfulVotes`, `totalVotes`), tracks `source` (`dataset` | `user` | `csv`), deduplicates via `reviewId` + normalized `contentHash`, and stores optional `mlPrediction` separately from `ratingSentiment`.
   - `AspectAnalysis`: Cached global/per-product aspect breakdown snapshots with supporting excerpts and heuristic limitations.
   - `Advertisement`: Saved grounded ad drafts with evidence snapshot, tone, format, generation mode, and edit flag.

4. **ML Microservice (`ml-service/`)**
   - Loads `ml-service/models/sentiment_model` **once** during FastAPI `lifespan` startup on CPU (`torch.inference_mode()`), minimizing latency and fitting comfortably in 8 GB RAM.
   - Exposes health, single/batch sentiment inference, contextual fashion aspect analysis, and extensible advertisement generation.

## Data Integrity Rules

- Original `source: "dataset"` reviews are read-only in `PUT`/`DELETE` endpoints to preserve benchmark integrity.
- Re-running `import:dataset` uses `$setOnInsert` on `reviewId`, guaranteeing idempotency.
- Product comparisons and trends are computed via live MongoDB aggregation pipelines.
