import asyncio
import os
from datetime import datetime, timedelta, timezone
from time import monotonic
from urllib.parse import quote

import httpx

BJ = timezone(timedelta(hours=8))


def local_date(value):
    if value:
        d = datetime.fromisoformat(value).astimezone(BJ)
        if d.year > 2001:
            return d.date().isoformat()


def record(r):
    return dict(
        word=r["voc_spelling"],
        count=r.get("study_count", 0),
        response=r.get("last_response"),
        **{k: local_date(r.get(k + "_study_date")) for k in ("first", "last", "next")},
    )


async def optional(call):
    try:
        return await call
    except (httpx.HTTPError, ValueError, KeyError):
        return None


class MaiMemo:
    def __init__(self, client, lex):
        self.client = client
        self.lex = lex
        self.cache = {}

    async def call(self, path, body=None, write=False):
        token = os.getenv("MAIMEMO_TOKEN")
        if not token:
            raise ValueError("missing token")
        key = (path, str(body))
        if not write and self.cache.get(key, (0,))[0] > monotonic():
            return self.cache[key][1]
        r = await self.client.request(
            "POST" if body is not None else "GET",
            "https://open.maimemo.com/open/api/v1/memo/" + path,
            json=body,
            headers={"Authorization": "Bearer " + token},
            timeout=8.5,
        )
        r.raise_for_status()
        obj = r.json()
        if not obj.get("success"):
            raise ValueError("upstream")
        if write or len(self.cache) > 400:
            self.cache.clear()
        if not write:
            ttl = (
                180
                if "query_study_records" in path
                else 30
                if body is not None
                else 300
            )
            self.cache[key] = (monotonic() + ttl, obj["data"])
        return obj["data"]

    async def today(self):
        progress = (await self.call("study/get_study_progress", {}))["progress"]
        n = min(1000, max(0, progress["total"]))
        rows = (
            (await self.call("study/get_today_items", {"limit": n}))["today_items"]
            if n
            else []
        )
        return {
            "progress": progress,
            "items": [
                dict(
                    **self.lex.entry(r["voc_spelling"]),
                    done=r["is_finished"],
                    fresh=r["is_new"],
                )
                for r in sorted(rows, key=lambda x: x["order"])[:n]
            ],
        }

    async def report(self):
        today = datetime.now(BJ).date()
        dates = [str(today + timedelta(days=i)) for i in range(1, 8)]

        async def query(**kwargs):
            return await optional(self.call("study/query_study_records", kwargs))

        plan, hard, total = await asyncio.gather(
            query(
                limit=1000,
                next_study_date={
                    "start": dates[0] + "T00:00:00+08:00",
                    "end": dates[-1] + "T23:59:59.999+08:00",
                },
            ),
            query(tags="STICKING", limit=50),
            query(as_count=True),
        )

        def expand(data):
            if data is not None:
                return [
                    {**self.lex.entry(r["voc_spelling"]), **record(r)}
                    for r in data.get("records", [])
                ]

        return {
            "dates": dates,
            "plan": expand(plan),
            "hard": expand(hard),
            "total": (total or {}).get("count"),
        }

    async def word(self, word):
        item = self.lex.entry(word)
        data = await optional(self.call("vocabulary?spelling=" + quote(word, safe="")))
        vid = ((data or {}).get("voc") or {}).get("id")
        if not vid:
            return item
        defs, phrases, notes, history = await asyncio.gather(
            *(
                optional(self.call(k + "?voc_id=" + quote(vid, safe="")))
                for k in ("interpretations", "phrases", "notes")
            ),
            optional(self.call("study/query_study_records", {"voc_ids": [vid]})),
        )
        records = (history or {}).get("records", [])
        return dict(
            **item,
            verified=True,
            partial=None in (defs, phrases, notes, history),
            personal=[
                r["interpretation"] for r in (defs or {}).get("interpretations", [])
            ],
            notes=[r["note"] for r in (notes or {}).get("notes", [])],
            examples=[
                {"phrase": r["phrase"], "interpretation": r.get("interpretation")}
                for r in (phrases or {}).get("phrases", [])
            ],
            record=record(records[0]) if records else None,
        )

    async def commit(self, d):
        def field(k, n):
            s = d.get(k)
            if not isinstance(s, str) or not s.strip() or len(s) > n:
                raise ValueError("invalid")
            return s.strip()

        kind = d.get("type")
        if d.get("confirmed") is not True or kind not in (
            "book",
            "add",
            "advance",
            "note",
            "phrase",
        ):
            raise ValueError("invalid")
        if kind == "book":
            payload = {
                "status": "UNPUBLISHED",
                "content": field("text", 2000),
                "title": field("title", 50),
                "brief": "WordOrbit",
                "tags": [],
            }
            return bool(
                (await self.call("notepads", {"notepad": payload}, True))["notepad"][
                    "id"
                ]
            )
        word = field("word", 100)
        if kind == "note":
            details = {"note_type": "联想.", "note": field("text", 300)}
        if kind == "phrase":
            details = {
                "phrase": field("text", 500),
                "interpretation": field("translation", 500),
                "tags": [],
                "origin": "WordOrbit",
            }
        vid = (await self.call("vocabulary?spelling=" + quote(word, safe="")))["voc"][
            "id"
        ]
        if kind == "add":
            return (
                await self.call(
                    "study/add_words", {"words": [{"id": vid}], "advance": False}, True
                )
            )["added_count"] == 1
        if kind == "advance":
            return (await self.call("study/advance_study", {"voc_ids": [vid]}, True))[
                "advanced_count"
            ] == 1
        return bool(
            (await self.call(kind + "s", {kind: dict(voc_id=vid, **details)}, True))[
                kind
            ]["id"]
        )
