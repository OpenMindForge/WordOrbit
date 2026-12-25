import os
import unittest
from unittest.mock import AsyncMock, patch

import httpx

from backend.cloud import MaiMemo, local_date
from backend.models import ChatBuilder, Lesson, Ollama, Tutor


class ModelTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.calls = []
        self.sequence = []
        self.remote = httpx.Response(
            200, json={"choices": [{"message": {"content": "早上好"}}]}
        )

        def serve(request):
            self.calls.append(request)
            if request.url.host == "127.0.0.1":
                self.assertNotIn("Authorization", request.headers)
                return httpx.Response(200, json={"message": {"content": "早安"}})
            self.assertEqual(request.headers["Authorization"], "Bearer test")
            return self.sequence.pop(0) if self.sequence else self.remote

        env = patch.dict(os.environ, TELEAI_API_KEY="test")
        env.start()
        self.addCleanup(env.stop)
        client = httpx.AsyncClient(transport=httpx.MockTransport(serve))
        self.addAsyncCleanup(client.aclose)
        self.tutor = Tutor(client)
        self.job = {"task": "translate", "text": "Good morning"}

    async def test_priority_and_cache(self):
        for _ in range(2):
            result = await self.tutor.ask(self.job)
            self.assertEqual(
                result, {"provider": "xing", "fallback": False, "translation": "早上好"}
            )
        self.assertEqual(len(self.calls), 1)

    async def test_local_only(self):
        result = await self.tutor.ask(dict(self.job, provider="ollama"))
        self.assertFalse(result["fallback"])
        self.assertEqual([r.url.host for r in self.calls], ["127.0.0.1"])

    async def test_fallback(self):
        self.remote = httpx.Response(503)
        result = await self.tutor.ask(self.job)
        self.assertTrue(result["fallback"])
        self.assertEqual(result["translation"], "早安")
        self.assertEqual(
            [r.url.host for r in self.calls],
            ["api-maas.teleai.com.cn"] * 3 + ["127.0.0.1"],
        )
        self.remote = httpx.Response(
            200, json={"choices": [{"message": {"content": "恢复正常"}}]}
        )
        self.assertEqual((await self.tutor.ask(self.job))["provider"], "xing")

    async def test_third_success_does_not_fallback(self):
        self.sequence = [httpx.Response(503), httpx.Response(200, json={"choices": []})]
        result = await self.tutor.ask(self.job)
        self.assertFalse(result["fallback"])
        self.assertEqual(result["provider"], "xing")
        self.assertEqual(len(self.calls), 3)

    async def test_second_success_for_review(self):
        import json

        self.sequence = [httpx.Response(429)]
        content = json.dumps(
            {
                "corrected": "Go.",
                "reason": "原因",
                "alternative": "Leave.",
                "tip": "提示",
            }
        )
        self.remote = httpx.Response(
            200, json={"choices": [{"message": {"content": content}}]}
        )
        result = await self.tutor.ask({"task": "review", "word": "go", "text": "Go."})
        self.assertFalse(result["fallback"])
        self.assertEqual(len(self.calls), 2)

    async def test_missing_key(self):
        with patch.dict(os.environ, TELEAI_API_KEY=""):
            self.assertTrue((await self.tutor.ask(self.job))["fallback"])
        self.assertEqual([r.url.host for r in self.calls], ["127.0.0.1"])

    async def test_bad_response(self):
        self.remote = httpx.Response(200, json={"choices": []})
        self.assertTrue((await self.tutor.ask(self.job))["fallback"])
        self.assertEqual(len(self.calls), 4)

    async def test_invalid(self):
        for job in [
            dict(self.job, text="a" * 601),
            dict(self.job, provider="other"),
            {"task": "bad"},
        ]:
            with self.assertRaises(ValueError):
                await self.tutor.ask(job)
        self.assertFalse(self.calls)

    def test_template_isolation(self):
        body = ChatBuilder(Ollama.defaults).build()
        body["options"]["num_ctx"] = 1
        self.assertNotEqual(Ollama.defaults["options"]["num_ctx"], 1)

    def test_story_must_cover_words(self):
        job = Lesson({"task": "story", "words": ["forge"]})
        with self.assertRaises(ValueError):
            job.parse(
                '{"title":"雨","lines":[{"phrase":"rain","interpretation":"雨"},'
                '{"phrase":"rain","interpretation":"雨"},{"phrase":"rain","interpretation":"雨"}]}'
            )


class CloudTests(unittest.IsolatedAsyncioTestCase):
    def test_dates(self):
        self.assertEqual(local_date("2026-12-29T16:00:00Z"), "2026-12-30")
        self.assertIsNone(local_date("2000-12-31T16:00:00Z"))

    async def test_validation_before_call(self):
        cloud = MaiMemo(None, None)
        cloud.call = AsyncMock()
        for body in [
            {"type": "add", "word": "go"},
            {"type": "delete", "confirmed": True},
            {"type": "phrase", "confirmed": True, "word": "go", "text": "Go!"},
        ]:
            with self.assertRaises(ValueError):
                await cloud.commit(body)
        cloud.call.assert_not_called()

    async def test_unpublished(self):
        cloud = MaiMemo(None, None)
        cloud.call = AsyncMock(return_value={"notepad": {"id": "abc"}})
        self.assertTrue(
            await cloud.commit(
                {"type": "book", "confirmed": True, "title": "Demo", "text": "go"}
            )
        )
        path, payload, write = cloud.call.call_args.args
        self.assertEqual(path, "notepads")
        self.assertTrue(write)
        self.assertEqual(payload["notepad"]["status"], "UNPUBLISHED")

    async def test_partial_word(self):
        from unittest.mock import Mock

        cloud = MaiMemo(None, Mock(entry=lambda word: {"word": word}))
        cloud.call = AsyncMock(
            side_effect=[
                {"voc": {"id": "a"}},
                ValueError(),
                {"phrases": [{"phrase": "Go!"}]},
                {},
                {},
            ]
        )
        item = await cloud.word("go")
        self.assertTrue(item["partial"])
        self.assertEqual(item["examples"][0]["phrase"], "Go!")
