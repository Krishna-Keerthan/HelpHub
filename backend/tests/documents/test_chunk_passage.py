import uuid

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncConnection

from tests.conftest import MakeTenant, SeededTenant
from tests.helpers.chat_helpers import seed_chunk

CONTENT = "Reset your password in Settings."


async def _headers(client: AsyncClient, tenant: SeededTenant) -> dict[str, str]:
    login = await client.post(
        "/auth/login",
        json={
            "tenant_slug": tenant["slug"],
            "email": tenant["email"],
            "password": tenant["password"],
        },
    )
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


async def test_passage_is_readable_only_in_its_tenant_until_deleted(
    client: AsyncClient, make_tenant: MakeTenant, owner_conn: AsyncConnection
) -> None:
    owner = await make_tenant()
    other = await make_tenant()
    chunk_id = await seed_chunk(owner_conn, owner, content=CONTENT)
    headers = await _headers(client, owner)
    document_id = (await client.get("/documents", headers=headers)).json()[0]["id"]
    url = f"/documents/{document_id}/chunks/{chunk_id}"

    found = await client.get(url, headers=headers)
    assert (found.status_code, found.json()) == (200, {"content": CONTENT})

    foreign = await client.get(url, headers=await _headers(client, other))
    assert foreign.status_code == 404

    wrong_doc = f"/documents/{uuid.uuid4()}/chunks/{chunk_id}"
    assert (await client.get(wrong_doc, headers=headers)).status_code == 404

    await client.delete(f"/documents/{document_id}", headers=headers)
    assert (await client.get(url, headers=headers)).status_code == 404
