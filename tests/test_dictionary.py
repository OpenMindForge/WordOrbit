import asyncio
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from backend.dictionary import DictionaryCache, validate_entry
from backend.lexicon import Lexicon
from backend.models import Lesson, Tutor


def sample():
    return {
        "senses": [{"label": "常用义", "zh": "建立", "en": "to form a relationship"}],
        "examples": [
            {"scene": scene, "phrase": phrase, "interpretation": "他们建立了联系。"}
            for scene, phrase in [
                ("生活", "They forge a bond."),
                ("职场", "We forged a partnership."),
                ("旅行", "They forge new ties abroad."),
            ]
        ],
        "formation": "单纯词",
        "contrast": "与 build 比较",
        "mistake": "注意时态",
        "memory": "锻造友谊",
        "collocations": [
            {
                "term": "forge a " + n,
                "phrase": "They forge a " + n + ".",
                "interpretation": "建立关系。",
            }
            for n in ("bond", "partnership")
        ],
        "derivatives": ["forgery"],
        "synonyms": ["build"],
        "antonyms": [],
        "related": ["metal"],
    }


class DictionaryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.path = Path(self.dir.name) / "cache.sqlite3"
        self.lex = Lexicon.__new__(Lexicon)
        self.lex.words = {"forge": ("", "", "", "", "", "p:forged/i:forging/3:forges")}
        self.payload = {"task": "dictionary", "word": "forge"}
        self.requests = []
        self.invalid = False
        self.no_remote = False

        async def respond(request):
            self.requests.append(request.url.host)
            data = json.dumps({} if self.invalid else sample())
            if request.url.host == "127.0.0.1":
                self.assertNotIn("authorization", request.headers)
                return httpx.Response(200, json={"message": {"content": data}})
            if self.no_remote:
                return httpx.Response(503)
            return httpx.Response(
                200, json={"choices": [{"message": {"content": data}}]}
            )

        self.client = httpx.AsyncClient(transport=httpx.MockTransport(respond))
        self.addAsyncCleanup(self.client.aclose)
        env = patch.dict(os.environ, TELEAI_API_KEY="mock")
        env.start()
        self.addCleanup(env.stop)
        self.tutor = self.make_tutor()

    def make_tutor(self):
        return Tutor(
            self.client, lexicon=self.lex, dictionary_cache=DictionaryCache(self.path)
        )

    async def test_persistence_and_refresh(self):
        first = await self.tutor.ask(self.payload)
        self.assertFalse(first["cached"])
        self.assertTrue(first["persisted"])
        next_tutor = self.make_tutor()
        self.assertTrue((await next_tutor.ask(self.payload))["cached"])
        self.assertFalse(
            (await next_tutor.ask(dict(self.payload, refresh=True)))["cached"]
        )
        self.assertEqual(len(self.requests), 2)

    async def test_concurrent_lookups(self):
        results = await asyncio.gather(
            *(self.tutor.ask(self.payload) for _ in range(6))
        )
        self.assertEqual(len(self.requests), 1)
        self.assertTrue(all(r["result"] == sample() for r in results))

    async def test_provider_isolation(self):
        await self.tutor.ask(self.payload)
        local = dict(self.payload, provider="ollama")
        self.assertFalse((await self.tutor.ask(local))["cached"])
        self.assertTrue((await self.tutor.ask(local))["cached"])
        self.assertEqual(self.requests, ["api-maas.teleai.com.cn", "127.0.0.1"])

    async def test_fallback_and_recovery(self):
        self.no_remote = True
        with patch("backend.models.asyncio.sleep"):
            self.assertTrue((await self.tutor.ask(self.payload))["fallback"])
        self.assertEqual(self.requests, ["api-maas.teleai.com.cn"] * 3 + ["127.0.0.1"])
        self.no_remote = False
        self.assertEqual((await self.tutor.ask(self.payload))["provider"], "xing")

    async def test_failed_refresh_preserves_previous_result(self):
        local = dict(self.payload, provider="ollama")
        await self.tutor.ask(local)
        self.invalid = True
        with self.assertRaises(RuntimeError):
            await self.tutor.ask(dict(local, refresh=True))
        self.assertTrue((await self.tutor.ask(local))["cached"])

    async def test_broken_cache_does_not_break_learning(self):
        self.path.mkdir()
        self.assertFalse((await self.tutor.ask(self.payload))["persisted"])

    def test_english_only(self):
        for word in [
            None,
            123,
            "",
            "中文",
            "hi@example.com",
            "a" * 101,
            "sk-12345",
            "https://example.com",
        ]:
            with self.assertRaises(ValueError):
                Lesson(dict(self.payload, word=word))
        self.assertIn("forged ahead", self.lex.variants("forge ahead"))

    def test_reject_partial_or_irrelevant_examples(self):
        lesson = Lesson(self.payload, self.lex)
        self.assertEqual(lesson.parse(json.dumps(sample())), sample())
        for key in sample():
            data = sample()
            del data[key]
            with self.assertRaises(ValueError):
                validate_entry(data, lesson.variants)
        for phrase in ("This is unrelated.", "A forgery.", "They forge a bond."):
            data = sample()
            data["examples"][1]["phrase"] = phrase
            with self.assertRaises(ValueError):
                validate_entry(data, lesson.variants)
