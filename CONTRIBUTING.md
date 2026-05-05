# Contributing

Thanks for contributing.

## Development Setup

1. Fork and clone the repository.
2. Install dependencies:
   - `backend`: `npm install`
   - `frontend`: `npm install`
   - `ml-service`: `pip install -r requirements.txt`
3. Copy env templates:
   - `backend/.env.example` -> `backend/.env`
   - `frontend/.env.example` -> `frontend/.env`

## Local Quality Checks

Run these before opening a PR:

1. `cd backend && npm run build`
2. `cd frontend && npm run build`
3. `cd ml-service && python -m unittest discover -s tests -v`

## PR Expectations

1. Keep PRs focused and small when possible.
2. Add or update tests for behavior changes.
3. Update docs and API notes when contracts change.
4. Include a short "what changed / why / how tested" summary.

## Commit Style

Suggested format:

- `feat: ...`
- `fix: ...`
- `docs: ...`
- `refactor: ...`
- `test: ...`

## Reporting Bugs

When reporting a bug, include:

1. Reproduction steps.
2. Expected behavior.
3. Actual behavior.
4. Environment details (OS, versions, Docker/non-Docker).
