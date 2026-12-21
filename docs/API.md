# REST API Reference

Base URL: `http://localhost:5000/api`

All responses use JSON with a `success` boolean. Errors return `{ success: false, error, message, details? }`.

## Health

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Returns backend uptime, MongoDB Atlas connection status, and FastAPI ML service status |

## Dashboard

| Method | Path | Query Params | Description |
|--------|------|--------------|-------------|
| `GET` | `/dashboard` | `productId`, `startDate`, `endDate` | Aggregated KPIs, sentiment donut counts, rating distribution, monthly trends, frequent aspects, top 10 product comparison, recent reviews |
| `GET` | `/dashboard/product-options` | — | Lightweight list of all ASINs sorted by review count |

## Products

| Method | Path | Query Params | Description |
|--------|------|--------------|-------------|
| `GET` | `/products` | `search`, `minRating`, `maxRating`, `minReviews`, `sortBy`, `sortOrder`, `page`, `limit` | Paginated ASIN catalog |
| `GET` | `/products/:productId` | `page`, `limit`, `sentiment` | Product summary, strengths, weaknesses, trend series, and paginated review history |

## Reviews

| Method | Path | Body / Params | Description |
|--------|------|---------------|-------------|
| `GET` | `/reviews` | `search`, `productId`, `rating`, `sentiment`, `sentimentType` (`rating`\|`ml`), `source`, `startDate`, `endDate`, `sortBy`, `sortOrder`, `page`, `limit` | Filtered, sorted, paginated review list |
| `GET` | `/reviews/:reviewId` | — | Fetch single review |
| `POST` | `/reviews` | `{ productId, summary?, review, rating, reviewDate? }` | Create user review (auto-derives `ratingSentiment`, deduplicates via `contentHash`, recomputes product stats) |
| `PUT` | `/reviews/:reviewId` | `{ summary?, review?, rating?, reviewDate? }` | Update user/CSV review (`dataset` reviews return `403`) |
| `DELETE` | `/reviews/:reviewId` | — | Delete user/CSV review (`dataset` reviews return `403`) |
| `POST` | `/reviews/upload-csv` | `multipart/form-data` field `file` (.csv, max 5 MB, max 2,000 rows) | Validate, deduplicate, and bulk-import CSV reviews |
| `POST` | `/reviews/:reviewId/analyze` | — | Run DistilBERT sentiment prediction via FastAPI and store result in `mlPrediction` |

## Aspect Insights

| Method | Path | Query Params | Description |
|--------|------|--------------|-------------|
| `GET` | `/aspects` | `productId`, `startDate`, `endDate`, `refresh` (`true`\|`false`) | Contextual aspect breakdown, excerpts, recommendations, and explicit limitations |

## Advertisements

| Method | Path | Body / Params | Description |
|--------|------|---------------|-------------|
| `GET` | `/ads` | `productId?` | List saved advertisements |
| `GET` | `/ads/evidence/:productId` | — | Evidence-backed positive aspects & summary stats for product |
| `POST` | `/ads/generate` | `{ productId, tone, outputFormat, selectedAspects? }` | Generate grounded marketing copy (ML service or explicitly labelled template fallback) |
| `POST` | `/ads` | Saved ad payload | Persist draft to MongoDB Atlas |
| `PUT` | `/ads/:id` | `{ headline?, body?, callToAction?, fullText? }` | Edit saved advertisement |
| `DELETE` | `/ads/:id` | — | Delete saved advertisement |

## ML Proxy

| Method | Path | Body | Description |
|--------|------|------|-------------|
| `GET` | `/ml/health` | — | Proxies FastAPI `GET /health` |
| `GET` | `/ml/metrics` | — | Returns real `data/metrics.json` and `data/dataset_report.json` |
| `POST` | `/ml/predict` | `{ text, summary? }` | Single-review DistilBERT sentiment prediction |
| `POST` | `/ml/predict/batch` | `{ items: [{ id, text, summary? }] }` | Batch DistilBERT prediction (max 200 items) |
