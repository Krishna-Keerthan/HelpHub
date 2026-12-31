from collections.abc import AsyncIterator

import pytest
from sqlalchemy.ext.asyncio import AsyncConnection

from app.core.config import settings
from app.services import chat
from app.services.followup import FALLBACK_CLARIFICATION, _safe_clarification
from app.services.llm import LLMError, Message
from tests.conftest import MakeTenant, SeededTenant, unit_vector
from tests.helpers.chat_helpers import AxisQueryEmbedder, principal_of, seed_chunk


class Embedder(AxisQueryEmbedder):
    """Only queries mentioning "token" match the seeded chunk."""

    async def embed_query(self, text: str) -> list[float]:
        return unit_vector(1.0) if "token" in text else unit_vector(0.0, 0.0, 1.0)


class ScriptedLLM:
    def __init__(self, *replies: str | Exception) -> None:
        self.replies = list(replies)
        self.calls = 0

    async def stream_chat(
        self, messages: list[Message], *, max_tokens: int
    ) -> AsyncIterator[str]:
        self.calls += 1
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        yield reply


async def _ask(
    tenant: SeededTenant, llm: ScriptedLLM, question: str, conversation_id=None
):
    ctx = await chat.prepare_chat(principal_of(tenant), conversation_id, question)
    events = [e async for e in chat.stream_answer(ctx, Embedder(), llm)]
    text = "".join(e.text for e in events if isinstance(e, chat.TokenEvent))
    return ctx.conversation_id, text, events


@pytest.fixture
async def conversation(
    make_tenant: MakeTenant, owner_conn: AsyncConnection, monkeypatch
):
    monkeypatch.setattr(settings, "min_retrieval_score", 0.6)
    tenant = await make_tenant()
    await seed_chunk(owner_conn, tenant, content="A token lasts 30 days.")
    llm = ScriptedLLM("Create a token [1].")
    conversation_id, _, _ = await _ask(tenant, llm, "How do I create a token?")
    return tenant, conversation_id


async def test_rewrite_is_searched_and_answered_with_sources(conversation) -> None:
    tenant, cid = conversation
    llm = ScriptedLLM("SEARCH: How long does a token last?", "30 days [1].")

    _, text, events = await _ask(tenant, llm, "How long does it last?", cid)

    assert (text, llm.calls) == ("30 days [1].", 2)
    assert events[0].sources and events[-1].cited == [1]


async def test_clarifies_once_then_refuses(conversation) -> None:
    tenant, cid = conversation
    question = "What problem are you seeing?"
    llm = ScriptedLLM(f"CLARIFY: {question}", "CLARIFY: Which problem?")

    _, first, events = await _ask(tenant, llm, "How do I fix this", cid)
    _, second, _ = await _ask(tenant, llm, "that thing", cid)

    assert (first, second) == (question, chat.REFUSAL_TEXT)
    assert (events[0].sources, events[-1].status) == ([], "complete")


@pytest.mark.parametrize(
    "reply",
    ["NONE", "It lasts 30 days.", "SEARCH: What is the weather?", LLMError()],
)
async def test_everything_else_is_refused(conversation, reply) -> None:
    tenant, cid = conversation

    _, text, events = await _ask(tenant, ScriptedLLM(reply), "What's the weather?", cid)

    assert (text, events[-1].status) == (chat.REFUSAL_TEXT, "no_answer")


async def test_first_message_never_calls_the_llm(make_tenant: MakeTenant) -> None:
    llm = ScriptedLLM()

    _, text, _ = await _ask(await make_tenant(), llm, "What's the weather?")

    assert (text, llm.calls) == (chat.REFUSAL_TEXT, 0)


@pytest.mark.parametrize(
    "text",
    [
        "Tokens last 30 days, is that the issue?",
        "It expires. Which one?",
        "Did you read [1]?",
        "Is it at www.example.com?",
        "You need to restart",
    ],
)
def test_clarification_that_could_carry_a_claim_is_replaced(text: str) -> None:
    assert _safe_clarification(text, "how do i fix this") == FALLBACK_CLARIFICATION
