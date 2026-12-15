
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.security import (
    create_access_token,
    hash_password,
)
from app.db import SessionLocal, engine
from app.main import app
from app.models import Role, User

ENDPOINTS = [
    "/api/v1/dashboard/summary",
    "/api/v1/logs",
    "/api/v1/users",
    "/api/v1/audit-logs",
]

@pytest.fixture
def role_tokens():
    assert engine.url.database == "stad_test"
    assert engine.url.host == "db_test"

    batch = uuid4().hex
    user_ids = []
    tokens = {}

    with SessionLocal() as db:
        for role_code in ("ADMIN", "ENGINEER", "VIEWER"):
            role = db.scalar(
                select(Role).where(Role.code == role_code)
            )

            assert role is not None

            user = User(
                email=f"{role_code.lower()}-{batch}@stad.local",
                full_name=f"STAD Security {role_code}",
                password_hash=hash_password(
                    "TestPasswordOnly-2026!"
                ),
                role_id=role.id,
                is_active=True,
                must_change_password=False,
                token_version=1,
            )

            db.add(user)
            db.flush()

            user_ids.append(user.id)

            tokens[role_code] = create_access_token(
                user_id=user.id,
                token_version=user.token_version,
            )

        db.commit()

    try:
        yield tokens
    finally:
        with SessionLocal() as db:
            db.execute(
                delete(User).where(User.id.in_(user_ids))
            )
            db.commit()


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_endpoints_require_authentication(endpoint):
    with TestClient(app) as client:
        response = client.get(endpoint)

    assert response.status_code == 401


@pytest.mark.parametrize(
    "role,endpoint,expected_status",
    [
        ("ADMIN", "/api/v1/dashboard/summary", 200),
        ("ENGINEER", "/api/v1/dashboard/summary", 200),
        ("VIEWER", "/api/v1/dashboard/summary", 200),

        ("ADMIN", "/api/v1/logs", 200),
        ("ENGINEER", "/api/v1/logs", 200),
        ("VIEWER", "/api/v1/logs", 200),

        ("ADMIN", "/api/v1/users", 200),
        ("ENGINEER", "/api/v1/users", 403),
        ("VIEWER", "/api/v1/users", 403),

        ("ADMIN", "/api/v1/audit-logs", 200),
        ("ENGINEER", "/api/v1/audit-logs", 403),
        ("VIEWER", "/api/v1/audit-logs", 403),
    ],
)
def test_access_control_matrix(
    role_tokens,
    role,
    endpoint,
    expected_status,
):
    with TestClient(app) as client:
        client.cookies.set(
            "stad_access_token",
            role_tokens[role],
        )

        response = client.get(endpoint)

    assert response.status_code == expected_status

    if expected_status == 403:
        assert response.json()["detail"] == (
            "Insufficient permissions"
        )