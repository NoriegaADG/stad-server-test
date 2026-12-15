
# STAD — System Architecture

## 1. Overview

STAD (Server Test Automation Dashboard) is a full-stack
application designed to manage and analyze automated
server test executions.

The system follows a client-server architecture with
a REST API and a relational database.

## 2. Architecture Diagram

```mermaid
flowchart TB
    U["User / Browser"]

    subgraph Frontend["Frontend — Vue 3 + TypeScript"]
        UI["Dashboard and Views"]
        ST["Pinia — Authentication State"]
        API["API Services"]
    end

    subgraph Backend["Backend — FastAPI"]
        RT["REST API Routes"]
        SEC["Authentication / RBAC / CSRF"]
        SV["Business Services"]
        PAR["Log Validation and Parser"]
        ORM["SQLAlchemy ORM"]
    end

    subgraph Data["Data Layer"]
        DB[("PostgreSQL 17")]
        MIG["Alembic Migrations"]
    end

    U --> UI
    UI --> ST
    UI --> API
    API -->|"HTTP / JSON / Multipart"| RT
    RT --> SEC
    SEC --> SV
    SV --> PAR
    SV --> ORM
    ORM --> DB
    MIG --> DB
```

In local development, Vite serves the frontend and
proxies `/api` requests to FastAPI on port 8000.

## 3. Frontend

**Technologies:** Vue 3, TypeScript, Pinia, Vue Router,
Vite and Vitest.

Main responsibilities:

- Authentication interface and session state.
- Dashboard statistics and execution trends.
- Execution history, filtering and file upload.
- Administrative user management.
- Audit log visualization.
- Client-side navigation and route guards.

Frontend permissions improve the user experience,
but they are not the primary security boundary.

## 4. Backend

**Technologies:** Python, FastAPI, Pydantic,
SQLAlchemy and Pytest.

Main responsibilities:

- JWT authentication using HttpOnly cookies.
- Role-based access control.
- CSRF validation for state-changing requests.
- User account management.
- Automated test log validation and parsing.
- Execution summary persistence.
- Dashboard statistics and trends.
- Audit event recording.

API endpoints use the `/api/v1` prefix.

## 5. Database

PostgreSQL stores the following primary entities:

| Entity | Purpose |
|---|---|
| roles | Available application roles |
| users | User accounts and authentication state |
| login_attempts | Failed login attempt tracking |
| test_executions | Parsed execution metadata and results |
| audit_logs | Security and administrative events |

Alembic manages database migrations.

Uploaded log content is validated and parsed. The
current implementation stores execution metadata
and SHA-256 hashes rather than the original log file.

## 6. Authentication and Authorization

STAD supports three roles:

- ADMIN: full application administration.
- ENGINEER: execution monitoring and log uploads.
- VIEWER: read-only execution monitoring.

Authentication uses JWT stored in HttpOnly cookies.

The backend validates the session, account state,
password-change requirements and role permissions.

CSRF tokens protect state-changing operations.

## 7. Log Upload Workflow

```mermaid
sequenceDiagram
    participant User
    participant Vue
    participant API as FastAPI
    participant DB as PostgreSQL

    User->>Vue: Select and upload log
    Vue->>API: Request CSRF token
    API-->>Vue: CSRF token
    Vue->>API: POST /api/v1/logs/upload
    API->>API: Authenticate and authorize
    API->>API: Validate CSRF and file
    API->>API: Parse and classify execution
    API->>API: Calculate SHA-256
    API->>DB: Save execution and audit event
    DB-->>API: Commit successful
    API-->>Vue: HTTP 201 + execution summary
    Vue-->>User: Display result and refresh history
```

The backend rejects invalid files, unauthorized
requests and duplicate SHA-256 hashes.

A log can produce one of four results:

- PASS
- FAIL
- ERROR
- INCOMPLETE

## 8. Audit Logging

STAD records security and administrative events,
including successful logins, logouts, log uploads
and supported user-management operations.

Audit records contain information such as the
actor ID, action, affected entity, timestamp,
IP address and event details.

Audit data is accessible only to ADMIN.

## 9. Testing and CI

Frontend tests use Vitest.

Backend tests use Pytest and an isolated PostgreSQL
database configured by `compose.test.yaml`.

GitHub Actions validates:

- Backend tests.
- Frontend unit tests.
- TypeScript compilation.
- Frontend production build.

## 10. Deployment Status

The current Docker Compose configuration supports
local backend and database execution.

Production deployment is not yet implemented.

Before production use, STAD requires additional
deployment hardening, including HTTPS, secure
cookie configuration, secret management,
database backups and operational monitoring.
```
