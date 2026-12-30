import pytest
from httpx import AsyncClient

from tests.conftest import MakeTenant


@pytest.mark.parametrize(
    ("role", "expected"), [("admin", 200), ("agent", 403), ("viewer", 403)]
)
async def test_only_admins_can_read_users(
    client: AsyncClient, make_tenant: MakeTenant, role: str, expected: int
) -> None:
    tenant = await make_tenant(role=role)
    login = await client.post(
        "/auth/login",
        json={
            "tenant_slug": tenant["slug"],
            "email": tenant["email"],
            "password": tenant["password"],
        },
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    for path in ("/users", f"/users/{tenant['user_id']}"):
        response = await client.get(path, headers=headers)
        assert response.status_code == expected, path