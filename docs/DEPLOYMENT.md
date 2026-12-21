# GitHub & Deployment Guide

## Preparing for GitHub

`.gitignore` is configured to exclude:
- `node_modules/`, Python `.venv/`
- All `.env` files (keeping `.env.example`)
- Raw datasets (`data/demo_reviews.json`, `*.csv`, `*.json.gz`) while keeping `data/dataset_report.json` and `data/metrics.json`
- Large model weight binaries (`*.safetensors`, `*.bin`, `*.pt`)

Verify before pushing:

```powershell
git init
git status
# Confirm NO .env files, model.safetensors, or demo_reviews.json appear in untracked files
git add .
git commit -m "Initial commit: Review Insight Generator"
git branch -M main
git remote add origin https://github.com/<your-username>/review-insight-generator.git
git push -u origin main
```

## MongoDB Atlas Setup

1. Create a free M0 cluster in MongoDB Atlas.
2. Create a database user with read/write access on the `review_insight` database.
3. Add your development IP (or host egress IPs) in **Network Access**.
4. Copy the connection string into `backend/.env` as `MONGODB_URI`.
5. Run `npm run import:dataset` and `npm run verify:stats` from `backend/`.

## Production Hosting Blueprint

- **Frontend (Vercel / Netlify):**
  - Root directory: `frontend`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variable: `VITE_API_BASE_URL=https://<your-backend-host>/api`
- **Backend (Render / Railway):**
  - Root directory: `backend`
  - Build command: `npm install`
  - Start command: `npm start`
  - Environment variables: `NODE_ENV=production`, `MONGODB_URI`, `ML_SERVICE_URL`, `CORS_ORIGIN=https://<your-frontend-host>`
- **ML Service (Hugging Face Spaces / Render / Docker VM):**
  - Mount or bundle `ml-service/models/sentiment_model` (remember model weights are ~268 MB).
  - Run `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
  - Keep `DEVICE=cpu` on CPU instances and allocate at least 1.5–2 GB RAM.
