
# STAD — Server Test Automation Dashboard

STAD is a full-stack web application for collecting, managing,
and analyzing automated server test results.

It provides execution history, server-level statistics, audit
trails, and role-based access control through a centralized
dashboard.

## Features

- Secure authentication using JWT stored in HttpOnly cookies.
- CSRF protection for state-changing operations.
- Role-based access control (ADMIN, ENGINEER, VIEWER).
- Automated test log uploads with file validation.
- SHA-256 duplicate detection.
- Execution results: PASS, FAIL, ERROR, INCOMPLETE.
- Dashboard with execution statistics and trends.
- Server and execution filtering.
- User management and administrative audit logs.
- Automated frontend and backend tests.

## Technology Stack

### Backend
- Python 3.14
- FastAPI
- SQLAlchemy
- PostgreSQL 17
- Alembic
- Pytest

### Frontend
- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Vitest

### Infrastructure
- Docker and Docker Compose
- GitHub Actions

## Architecture

The Vue frontend communicates with the FastAPI REST API.

FastAPI handles authentication, authorization, validation,
business logic, and database operations.

PostgreSQL stores users, roles, test executions,
login attempts, and audit records.

Alembic manages database schema migrations.

## Access Control

| Feature | ADMIN | ENGINEER | VIEWER |
|---|---|---|---|
| Dashboard | Yes | Yes | Yes |
| Execution history | Yes | Yes | Yes |
| Upload logs | Yes | Yes | No |
| Manage users | Yes | No | No |
| Audit logs | Yes | No | No |

Permissions are enforced by the backend, not only
by frontend route guards.

## Running Locally

### Prerequisites

- Docker Desktop with Docker Compose
- Node.js compatible with the frontend package requirements
- npm

### 1. Configure environment variables

Copy `.env.example` to `.env` in the repository root.

Set a strong database password and update `DATABASE_URL`
to use the same credentials.

Replace `JWT_SECRET_KEY` with a securely generated secret.

Never commit `.env` files or actual credentials.

### 2. Start the backend and database

```bash
docker compose up -d --build
```

Apply database migrations:

```bash
docker compose exec backend alembic upgrade head
```

Create the initial administrator:

```bash
docker compose exec backend python -m app.scripts.bootstrap_admin
```

Follow the interactive prompts. The initial administrator
must change their temporary password after signing in.

### 3. Start the frontend

```bash
cd frontend
npm ci
npm run dev
```

Default local development URLs:

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API documentation: http://localhost:8000/docs
- API health: http://localhost:8000/api/v1/health

The Vite development server proxies `/api` requests
to the backend on port 8000.

## Supported Log Files

STAD accepts compatible `.log` and `.txt` files,
with a maximum size of 20 MB.

Files must follow the expected test log structure.

Execution results are classified into:

- PASS
- FAIL
- ERROR
- INCOMPLETE

Duplicate file content is rejected using SHA-256.

## Automated Testing

### Frontend

From the `frontend` directory:

```bash
npm run test:unit -- --run
npm run type-check
npm run build
```

### Backend

Backend integration tests run against an isolated
PostgreSQL test database defined in `compose.test.yaml`.

Set `STAD_TEST_DB_PASSWORD` and `JWT_SECRET_KEY`
in your shell environment before running:

```bash
docker compose -f compose.test.yaml run --rm --build tests
```

Clean up the test environment:

```bash
docker compose -f compose.test.yaml down -v
```

Never run the test suite against a production database.

## Continuous Integration

GitHub Actions automatically validates:

- Backend tests with PostgreSQL.
- Frontend unit tests.
- TypeScript checks.
- Frontend production build.

## Project Status

STAD currently supports local development and automated
integration testing.

Production deployment, infrastructure hardening,
and operational documentation are planned improvements.

## Author

Dionisio German Noriega Alvarez

Systems Engineer | Backend & Full Stack Development
