# Review Insight Generator

A full-stack MERN application that turns e-commerce customer reviews into actionable product insights and evidence-based marketing copy. It combines customer-review analytics with a fine-tuned DistilBERT sentiment classifier running in a separate Python microservice.

**Developer:** Naveena S K

**Live demo:** [Review Insight Generator](https://review-insight-generator.onrender.com/)

## Problem Statement

Businesses receive thousands of customer reviews, making it difficult to manually identify recurring complaints, product strengths and customer sentiment. This application centralizes reviews, summarizes useful patterns and generates advertisement drafts grounded in existing customer feedback.

## Features

- **Dashboard:** Total reviews, average ratings, sentiment distribution, review trends and product comparisons.
- **Product insights:** Search products by ASIN and explore their ratings, strengths and weaknesses.
- **Review management:** Filter, search, paginate and manage user-created reviews locally; validated CSV imports with deduplication.
- **Aspect analysis:** Identify feedback about quality, comfort, size, fit, material, design, durability, price, delivery and packaging, with negation and mixed-sentiment handling.
- **Advertisement generator:** Create editable, evidence-grounded text in different tones and formats; copy drafts or save them in local write-enabled mode.
- **ML playground:** Enter a new review and receive predicted sentiment, confidence and class probabilities from the fine-tuned model.
- **Responsive interface:** Light and dark themes, charts, loading states and error feedback.

## Live Demonstration

1. Open the [dashboard](https://review-insight-generator.onrender.com/) to explore the deployed dataset and product analytics.
2. Open the [ML playground](https://review-insight-generator.onrender.com/model), enter a review and run sentiment prediction.
3. Open the [advertisement generator](https://review-insight-generator.onrender.com/ads), select a product, choose a tone and format, and generate grounded advertisement text.

The public demo is intentionally read-only for stored reviews and advertisements. Visitors can still run individual sentiment predictions and generate unsaved ad drafts. Free-tier services may take time to wake up after inactivity.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, Recharts |
| Backend | Node.js, Express.js, Zod, Mongoose |
| Database | MongoDB Atlas |
| ML microservice | Python, FastAPI, fine-tuned DistilBERT, ONNX Runtime |
| Deployment | Render, Docker, private model artifact hosting |
| Development | Git, GitHub, VS Code |

## Architecture

```mermaid
flowchart LR
    U[User] --> F[React frontend]
    F --> B[Node.js / Express REST API]
    B --> D[(MongoDB Atlas)]
    B --> M[FastAPI ML microservice]
    M --> S[DistilBERT ONNX INT8]
    M --> A[Aspect analysis and ad generation]
```

The MERN application is responsible for review management, database queries, validation and analytics. Express calls the separate ML service for sentiment inference and analytical features. Model artifacts and credentials are kept outside the public source repository.

## Repository Structure

```text
Review-Insight-Generator/
├── backend/       # Express routes, controllers, middleware, models, scripts and tests
├── frontend/      # React pages, UI components, charts and API client
├── ml-service/    # FastAPI, inference, aspect analysis, ad generation, training and tests
├── data/          # Dataset report and model evaluation metrics
└── docs/          # Architecture, API, ML integration and deployment guides
```

## Dataset and Model Evaluation

The deployed application uses a prepared sample of Amazon customer reviews.

| Measure | Value |
| --- | ---: |
| Reviews | 9,987 |
| Unique product IDs | 341 |
| Average rating | 4.26 / 5 |
| Positive rating-derived reviews | 7,985 |
| Neutral rating-derived reviews | 1,071 |
| Negative rating-derived reviews | 931 |

Rating-derived sentiment and ML-predicted sentiment are explicitly distinguished. The model uses three sentiment classes: negative, neutral and positive.

| ML evaluation | Result |
| --- | ---: |
| Original model held-out test accuracy | 86.86% |
| Original model held-out macro F1 | 0.7265 |
| Original model validation accuracy (export comparison) | 86.80% |
| Quantized INT8 validation accuracy | 86.36% |
| Original vs. quantized prediction agreement | 96.98% |
| Quantized model artifact size | Approximately 64.3 MiB |

The INT8 candidate was evaluated on 5,000 validation examples before deployment. Validation metrics for the optimized model are not presented as held-out test results. See `data/metrics.json` and the training notebooks for the original evaluation and export workflow.

## Installation and Local Execution

### Prerequisites

- Node.js 20 or later (developed with Node.js 24)
- Python 3.10 or later
- MongoDB Atlas or a compatible MongoDB instance
- Git

### 1. Clone the repository

```powershell
git clone https://github.com/Naveena-14/Review-Insight-Generator.git
cd Review-Insight-Generator
```

### 2. Configure local environment variables

From the repository root:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
Copy-Item ml-service\.env.example ml-service\.env
```

Set `MONGODB_URI` in `backend/.env` to your own MongoDB connection string. The local example configuration uses backend port 5000, frontend port 5173 and ML port 8000. Keep actual secrets in local environment files only.

### 3. Install dependencies

Open a terminal at the repository root:

```powershell
cd backend
npm ci
cd ..\frontend
npm ci
cd ..\ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-onnx.txt
```

### 4. Configure the ML model

For low-memory CPU inference, set `INFERENCE_ENGINE=onnx` in `ml-service/.env` and place an authorized compatible quantized model at `ml-service/models/sentiment_model/model_int8.onnx`.

Alternatively, supply the validated HTTPS artifact URL and SHA-256 checksum (and a private download token if needed) through the corresponding environment variables in `ml-service/.env.example`.

The deployed weights, raw review dataset and private credentials are intentionally not distributed with this repository. The training and ONNX export notebooks are included under `ml-service/training/`. Without the compatible weights, local ML inference is unavailable; the hosted demo provides a working inference example.

### 5. Prepare reviews

Use an authorized dataset with the expected schema or create/upload your own reviews using local review management. For the original import workflow, place an authorized JSON dataset at `data/demo_reviews.json`, then run from the backend directory:

```powershell
npm run import:dataset
npm run verify:stats
```

The importer validates records and avoids duplicate review IDs. A fresh database will not automatically contain the hosted demo dataset.

### 6. Start the services

Open three terminals, each starting from the repository root.

**Terminal 1 — ML service**

```powershell
cd ml-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — Express API**

```powershell
cd backend
npm run dev
```

**Terminal 3 — React frontend**

```powershell
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## Validation, Error Handling and Security

- Request validation, sanitization, normalized content hashing and CSV deduplication. Review and product pagination validates page numbers from 1 to 10,000; invalid pages return HTTP 400 with `VALIDATION_ERROR`.
- Centralized API error handling and service health checks.
- Rate limiting and controlled CORS configuration.
- Production public-demo middleware blocks persistent writes and redacts original review content.
- Deployed backend uses a separate read-only MongoDB user.
- ML-service requests use a shared server-side token in hosted mode.
- Model artifact integrity is checked using SHA-256 for remote downloads.
- Secrets, private datasets, virtual environments and large model files are excluded from Git.

## Testing

Run the following from the relevant directories:

```powershell
# backend/
npm test

# frontend/
npm run build

# ml-service/
.\.venv\Scripts\python.exe -m pip install pytest
.\.venv\Scripts\python.exe -m pytest -q
```

### Previously verified results

- Backend: **9 tests passed, 0 failed** after the pagination fix, including two focused pagination tests, public-mode write protection, redaction, sentiment mapping, content hashing, CSV parsing and aspect analysis.
- Frontend: production Vite build succeeded.
- Python: the original two aspect/ad-generation tests passed; additional ONNX-runtime tests are included.
- Local ONNX inference: returned positive sentiment with 99.13% confidence for a positive fabric-quality review.
- Hosted API health: MongoDB connected and quantized DistilBERT loaded.
- Live dashboard, single-review inference and advertisement text generation were manually exercised.

## Known Limitations

- The public demo does not allow modifying shared reviews or saving advertisements; these workflows are available in local write-enabled mode.
- Advertisements are editable text drafts generated from grounded templates, not image or video advertisements. No external generative LLM is currently configured.
- Aspect extraction is heuristic and may miss nuanced language, sarcasm or complex context.
- The sentiment model is trained on the available review domain and is not equally accurate across every class or product category.
- Rating-derived labels are proxy ground truth and may differ from the sentiment expressed in review text.
- Raw review data and model weights are excluded from the public repository; local reproduction requires authorized compatible artifacts.
- Free hosting can introduce cold-start delays.

## Code0 (CodeZero AI IDE) Usage

I used the Frigga Labs CodeZero AI IDE VS Code extension (`frigga.code0`) with GitHub Copilot CLI configured and authenticated. I used Code0 for the following development activities on 28 December 2026 during final assessment preparation.

| Activity | How Code0 helped | Independent verification | Outcome |
| --- | --- | --- | --- |
| Backend code review | Reviewed validation and error handling without changing files. Flagged unsafe pagination, inconsistent error mappings, CSV validation gaps and malformed analytics filters. | Prioritized the pagination finding and independently ran focused tests after the fix. | Identified a concrete pagination bug; retained other suggestions as future improvements. |
| Pagination bug fix | Updated review and product pagination to reject invalid page values, with omitted pages defaulting to 1 and valid pages limited to safe integers from 1 to 10,000. Added focused tests. | Independently ran the backend suite in PowerShell and confirmed both pagination tests passed. | Invalid page values are rejected by the new validation; the controllers return HTTP 400 with `VALIDATION_ERROR`. |
| Regression testing | Reviewed pagination test coverage and ran the complete backend suite. Reported nine passing tests and no failures. | Independently executed `npm --prefix backend test`; verified nine passed, zero failed. | Existing unit tests remained green and the new pagination cases passed, including missing, fractional, negative, zero, infinite, non-numeric and excessive page values. |

Code0 was used as an assistant, not as a substitute for verification. I independently ran the test suite and used the actual output rather than relying only on the tool's summary. The focused pagination tests exercise the page-validation helper; they are not full end-to-end HTTP integration tests. Other hardening recommendations identified during review, including stricter CSV and analytics-filter validation and expanded HTTP error mapping, remain future work.

## Further Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [REST API reference](docs/API.md)
- [ML integration](docs/ML_INTEGRATION.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Public demo configuration](docs/PUBLIC_DEMO_SETUP.md)
