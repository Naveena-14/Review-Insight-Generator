# Public portfolio demo — deployment checklist

Use this after successfully running the original application locally. The public demo is read-only; the normal local application keeps its review CRUD and CSV upload. Production API responses omit original review text, summaries and quoted excerpts pending redistribution-rights verification. Users can privately enter a review for live inference and generate an unsaved evidence-grounded template ad. No public account can modify the shared dataset.

## 1. Verify the patch locally
Keep the original model and existing .env files. Stop the three local servers, copy these patch files into the repository root, then run:
- In backend: `npm test`, then `npm audit --omit=dev`.
- In frontend: `npm run build`.
- In ml-service: `.\.venv\Scripts\python.exe -m pytest -q` (pytest and NumPy must be installed).
- Start all three services as before and test single-review prediction, read-only/public behavior, aggregate dashboards, and local editable mode. No retraining or dataset import is needed.

For a local rehearsal, set PUBLIC_DEMO_MODE=true in backend/.env and VITE_PUBLIC_DEMO=true in frontend/.env (restart both); turn these off for local management. Public mode rejects POST requests except /api/ml/predict and /api/ads/generate, and rejects all PUT/PATCH/DELETE requests. It limits prediction and ad requests per IP. Production always uses the public guard.

## 2. Model hosting candidate
Open ml-service/training/export_onnx_colab.ipynb in Colab. It loads the saved trained checkpoint, exports ONNX, quantizes to INT8, compares against the original on validation data, and only copies the candidate to Drive if its validation gate passes. It does not retrain. Keep original test metrics identified as original model metrics. ONNX validation results are separate.
Choose a host after testing the artifact and memory; free tiers may not have sufficient RAM. Static frontend hosting cannot run the Python ML service. You can use a trusted private artifact store accessible via an HTTPS download URL, setting the SHA256 from the validation report. Do not put secret tokens or large weights in Git. Docker build context is ml-service, with the supplied Dockerfile. One worker, CPU ONNX, small inference batches. The artifact is downloaded on startup if not already present. Test actual RAM, cold startup, repeated inference, and token enforcement. If constrained hosting fails, use an appropriately sized CPU instance rather than displaying simulated ML results.

ML environment on the host (secrets in host settings):
- ML_HOSTED=true
- ML_SERVICE_TOKEN=<long random shared secret>
- INFERENCE_ENGINE=onnx
- MODEL_ONNX_URL=<trusted HTTPS artifact URL>
- MODEL_ONNX_SHA256=<validated digest>
- MODEL_DOWNLOAD_TOKEN=<optional private artifact bearer token>
- AD_GENERATION_PROVIDER=template
- DEVICE=cpu
- BATCH_SIZE=4
- MAX_BATCH_INPUT=8
- Health check: /ready (no token needed); other endpoints require X-ML-Service-Token.
The host supplies PORT. Do not use the original local credentials on the host.

## 3. Atlas + backend
Create a separate Atlas database user with only read access on review_insight, leave collection blank. Use that user for deployed backend, NOT review_app with readWrite. Allowlist only the hosting service's documented outbound IP range where available. Do not blindly expose the database to all IPs. Use host secrets for the encoded connection URI with /review_insight database, plus:
- NODE_ENV=production
- ML_SERVICE_URL=https://your-ml-host
- ML_SERVICE_TOKEN=<same shared secret>
- CORS_ORIGIN=https://your-frontend-host (exact origin)
Build: npm ci; start: npm start. Root: backend. Do not import the dataset from this account; the verified dataset is already in Atlas. Test /api/health, /api/dashboard and /api/ml/health.

## 4. Frontend
Root: frontend. Build npm run build, output dist. Set VITE_API_BASE_URL=https://your-backend-host/api and VITE_PUBLIC_DEMO=true. Only rebuild after updating the variables. The Vercel SPA routing config is included. Never place MongoDB URI or ML token in frontend env.
Verify new predictions use the hosted ML model, dashboards are populated, no shared writes are possible, dark/light themes and deep links work. A cold-start free tier may take longer to respond.
Review the source archive and Git staged changes for secrets, verify dataset terms before making the repo public, and add a model/artifact retrieval guide for reproducibility. Do not publish dataset or weights without applicable permission. No public site has been deployed by this patch.
