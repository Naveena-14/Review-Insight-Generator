# Review Insight Generator

Transform real e-commerce customer reviews into actionable business insights, identify product strengths and weaknesses, and generate evidence-grounded marketing advertisements.

Built as a modular, production-style full-stack & ML application: **React + Vite + Tailwind CSS → Node.js + Express + MongoDB Atlas → Python FastAPI + fine-tuned DistilBERT**.

## Key Features

- **Executive Dashboard:** KPI cards, rating-derived sentiment donut chart, rating distribution bar chart, monthly review trends, frequently mentioned fashion aspects, top product comparison, recent reviews, and product/date-range filters.
- **Products & Detail View:** Searchable, filterable, sortable product catalog using original Amazon ASINs (zero fabricated product names or images), individual sentiment breakdown, strengths, weaknesses, and full review history.
- **Review Management:** Search, multi-facet filtering (product, rating, date, source, rating-derived vs ML-predicted sentiment), pagination, full review viewer, CRUD for user-created reviews (original dataset reviews stay read-only), CSV upload with validation & deduplication, and single-review DistilBERT inference.
- **Aspect Insights:** Whole-word contextual analysis across 10 fashion aspects (`quality`, `comfort`, `size`, `fit`, `material`, `design`, `durability`, `price`, `delivery`, `packaging`) with contrast clause splitting, negation windows, mixed-sentiment tracking, supporting excerpts, recommendations, and explicit heuristic limitations.
- **Advertisement Generator:** Evidence-backed copy generation across 4 tones (`professional`, `premium`, `friendly`, `persuasive`) and 3 formats (`social_caption`, `product_description`, `short_ad`). Supports editing, copying, and saving drafts to MongoDB Atlas. Explicitly labels template-based fallback mode when no external LLM is configured.
- **ML Metrics & Live Playground:** Displays exact metrics from `data/metrics.json` and split verification from `data/dataset_report.json`, plus a live single-review tester routed through Express → FastAPI → DistilBERT.
- **Intentional Light & Dark UI:** Persistent light (`#F8FAFC` / `#6366F1`) and dark (`#09090F` / `#A78BFA`) SaaS themes, collapsible sidebar, loading skeletons, toast notifications, and theme-aware Recharts visualizations.

## Repository Structure

```text
review-insight-generator/
├── backend/       # Express.js REST API, Mongoose models, import & verification scripts
├── frontend/      # React 18, Vite, Tailwind CSS, Recharts, Lucide React
├── ml-service/    # FastAPI microservice serving fine-tuned DistilBERT + aspects + ad gen
├── data/          # demo_reviews.json (gitignored), dataset_report.json, metrics.json
└── docs/          # Architecture, API reference, ML integration, deployment guides
```

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+ (verified with Node `v24.15.0`)
- Python 3.10+
- MongoDB Atlas cluster connection string (`MONGODB_URI`)

### 2. Configure Environment Variables

Copy the example files (never commit real `.env` files):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item ml-service\.env.example ml-service\.env
Copy-Item frontend\.env.example frontend\.env
```

Edit `backend/.env` and set your MongoDB Atlas connection string:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/review_insight?retryWrites=true&w=majority
```

### 3. Install Dependencies

```powershell
# Backend
cd backend
npm install

# Frontend
cd ..\frontend
npm install

# ML Service (create isolated venv; CPU PyTorch keeps RAM/disk usage low on 8 GB laptops)
cd ..\ml-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

### 4. Import the Demo Dataset into MongoDB Atlas

```powershell
cd backend
npm run import:dataset
npm run verify:stats
```

Expected dataset counts (from `data/demo_reviews.json` / `data/dataset_report.json`):
- **9,987** real Amazon reviews
- **341** unique products (ASINs)
- Rating-derived sentiment: **7,985 positive**, **1,071 neutral**, **931 negative**
- Average rating: **4.26 / 5**

The importer is idempotent (`$setOnInsert` keyed by `reviewId`), so re-running never creates duplicates.

### 5. Start All Three Services

Open three terminals:

```powershell
# Terminal 1 — Python FastAPI ML Service (loads ml-service/models/sentiment_model once at startup)
cd ml-service
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Express Backend API
cd backend
npm run dev

# Terminal 3 — React Vite Frontend
cd frontend
npm run dev
```

Visit `http://localhost:5173`.

## Testing

```powershell
# Backend unit tests
cd backend
npm test

# ML service aspect & ad generator unit tests (works without torch installed)
cd ml-service
python -m unittest discover -s tests

# Production frontend build check
cd frontend
npm run build
```

## Provenance & Integrity Principles

- **Zero fake data:** All dashboards, charts, aspects, and ad drafts reflect actual stored reviews.
- **Rating-derived vs ML sentiment:** Always visibly distinguished with dedicated badges (`Rating: Positive` vs `ML: Positive (94%)`).
- **Original identifiers:** Products use their original Amazon ASIN (`product_id`) without invented names or images.
- **Real evaluation metrics:** `data/metrics.json` reports held-out product-disjoint test accuracy `0.8686` and macro F1 `0.7265`.

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [ML Integration Guide](docs/ML_INTEGRATION.md)
- [GitHub & Deployment Guide](docs/DEPLOYMENT.md)
