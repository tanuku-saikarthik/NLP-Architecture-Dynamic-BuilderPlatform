# NLP Architecture Developer Platform

Open-source full-stack platform for designing, validating, versioning, publishing, and exporting NLP model architectures (PyTorch + HuggingFace).

## What This Project Does

- Visual drag-and-drop NLP pipeline builder.
- Structural + research sanity validation.
- Version snapshots with restore.
- Public pipeline gallery + clone workflow.
- Code export package for training outside the platform.

## Advanced Cases Handled

- Strict backend payload validation (shape, types, limits, duplicate block IDs).
- Public pipeline immutability enforcement (`public` pipelines are read-only).
- Safer Mongo ID parsing and consistent API error responses.
- Snapshot retention cap to prevent unbounded growth.
- ML service warnings for unknown parameters and risky configurations.
- Deeper validation checks (sequence/CRF constraints, long-sequence warnings, RNN dropout edge behavior).
- Hardened code generation:
  - Safer bool/number coercion.
  - CRF label masking for ignored tokens.
  - Robust max-pooling fallback for all-masked rows.
  - Additional exported files: `requirements.txt` and `README.md`.

## Monorepo Layout

```text
frontend/     React + Vite + TypeScript UI
backend/      Node.js + Express + TypeScript API
ml-service/   FastAPI + Pydantic validator/codegen service
```

## Core Endpoints

### Backend (`/api`)

- `GET /health`
- `POST /validate`
- `POST /codegen`
- `POST /projects`
- `GET /projects`
- `GET /projects/public/gallery`
- `GET /projects/:id`
- `PUT /projects/:id`
- `DELETE /projects/:id`
- `POST /projects/:id/clone`
- `GET /projects/:id/snapshots`
- `POST /projects/:id/snapshots`
- `POST /projects/:id/restore/:snapshotId`

### ML Service

- `GET /health`
- `POST /validate`
- `POST /generate`

## Local Development

### 1) Environment files

- `backend/.env` from `backend/.env.example`
- `frontend/.env` from `frontend/.env.example`

### 2) Install dependencies

- Backend: `cd backend && npm install`
- Frontend: `cd frontend && npm install`
- ML service: `cd ml-service && pip install -r requirements.txt`

### 3) Run services (3 terminals)

- Backend: `cd backend && npm run dev`
- ML service: `cd ml-service && uvicorn app.main:app --reload --port 8000`
- Frontend: `cd frontend && npm run dev`

### 4) Open

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- ML docs: `http://localhost:8000/docs`

## Docker (One Command)

```bash
docker-compose up --build
```

Then open:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000/api/health`
- ML: `http://localhost:8000/docs`

## Testing And Verification

- Backend build: `cd backend && npm run build`
- Frontend build: `cd frontend && npm run build`
- ML tests: `cd ml-service && python -m unittest discover -s tests -v`

GitHub Actions CI is included at `.github/workflows/ci.yml`.

## Open Source Files Included

- `LICENSE` (MIT)
- `CONTRIBUTING.md`
- `CODE_OF_CONDUCT.md`
- `SECURITY.md`
- `.github/workflows/ci.yml`

## Run Commands (Copy/Paste)

```bash
# 1) Backend
cd backend
npm install
npm run dev
```

```bash
# 2) ML service (new terminal)
cd ml-service
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

```bash
# 3) Frontend (new terminal)
cd frontend
npm install
npm run dev
```

```bash
# Optional: Docker full stack
docker-compose up --build
```
