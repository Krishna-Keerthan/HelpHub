import pytest
from httpx import AsyncClient

from app.core.config import settings
from tests.conftest import MakeTenant, SeededTenant


async def _login_codes(client: AsyncClient, tenant: SeededTenant, n: int) -> list[int]:
    body = {
        "tenant_slug": tenant["slug"],
        "email": tenant["email"],
        "password": tenant["password"],
    }
    return [(await client.post("/auth/login", json=body)).status_code for _ in range(n)]


async def test_demo_account_gets_the_demo_limit(
    client: AsyncClient, make_tenant: MakeTenant, monkeypatch: pytest.MonkeyPatch
) -> None:
    demo = await make_tenant(role="viewer")
    monkeypatch.setattr(settings, "demo_tenant_slug", demo["slug"])
    monkeypatch.setattr(settings, "demo_email", demo["email"])

    assert await _login_codes(client, demo, 21) == [200] * 20 + [429]


@pytest.mark.parametrize("setting", ["demo_tenant_slug", "demo_email"])
async def test_one_matching_value_is_not_enough(
    client: AsyncClient,
    make_tenant: MakeTenant,
    monkeypatch: pytest.MonkeyPatch,
    setting: str,
) -> None:
    tenant = await make_tenant()
    value = tenant["slug"] if setting == "demo_tenant_slug" else tenant["email"]
    monkeypatch.setattr(settings, setting, value)

    assert await _login_codes(client, tenant, 6) == [200] * 5 + [429]