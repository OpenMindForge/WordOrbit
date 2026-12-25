"""Validated AI dictionary entries and a local cache independent of chat history."""

import asyncio
import json
import re
import sqlite3
from contextlib import closing
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from .lexicon import ROOT

English = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=400, pattern=r"[a-zA-Z]"
    ),
]
Chinese = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, max_length=400, pattern=r"[\u3400-\u9fff]"
    ),
]


class Sense(BaseModel):
    label: Chinese
    zh: Chinese
    en: English


class Sentence(BaseModel):
    phrase: English
    interpretation: Chinese


class Example(Sentence):
    scene: Chinese


class Pairing(Sentence):
    term: English


class Entry(BaseModel):
    senses: list[Sense] = Field(min_length=1, max_length=5)
    examples: list[Example] = Field(min_length=3, max_length=5)
    formation: Chinese
    contrast: Chinese
    collocations: list[Pairing] = Field(min_length=2, max_length=5)
    mistake: Chinese
    memory: Chinese
    derivatives: list[English] = Field(max_length=5)
    synonyms: list[English] = Field(max_length=5)
    antonyms: list[English] = Field(max_length=5)
    related: list[English] = Field(min_length=1, max_length=5)


def term(value):
    word = " ".join(value.split()).replace("’", "'") if isinstance(value, str) else ""
    if len(word) > 100 or not re.fullmatch(
        r"[A-Za-z]+(?:[-'][A-Za-z]+)*(?: [A-Za-z]+(?:[-'][A-Za-z]+)*){0,7}", word
    ):
        raise ValueError("word")
    return word


def validate_entry(data, variants):
    entry = Entry.model_validate(data)
    sentences = {row.phrase.casefold() for row in entry.examples}
    if len(sentences) < 3 or len({row.scene for row in entry.examples}) < 3:
        raise ValueError("duplicate examples")
    pattern = re.compile(
        r"(?<![a-z])(?:" + "|".join(map(re.escape, variants)) + r")(?![a-z])",
        re.IGNORECASE,
    )
    if any(not pattern.search(row.phrase.replace("’", "'")) for row in entry.examples):
        raise ValueError("missing target")
    if any(re.search(r"[\u3400-\u9fff]", s.en) for s in entry.senses):
        raise ValueError("English required")
    if any("中文释义" in s.zh or "英文定义" in s.en for s in entry.senses):
        raise ValueError("placeholder")
    return entry.model_dump()


class DictionaryCache:
    """Keep only validated results. Cache keys separate both model families."""

    version = 2

    def __init__(self, path=ROOT / ".local" / "dictionary.sqlite3"):
        self.path = path
        self.pending = {}

    def _store(self, key, result=None):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path, timeout=2)) as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS entries (key TEXT PRIMARY KEY, payload TEXT NOT NULL)"
            )
            if result is None:
                row = db.execute(
                    "SELECT payload FROM entries WHERE key=?", (key,)
                ).fetchone()
                return json.loads(row[0]) if row else None
            with db:
                db.execute(
                    "INSERT OR REPLACE INTO entries VALUES (?,?)",
                    (key, json.dumps(result, ensure_ascii=False)),
                )
                db.execute(
                    "DELETE FROM entries WHERE rowid IN (SELECT rowid FROM entries ORDER BY rowid DESC LIMIT -1 OFFSET 2000)"
                )

    async def fetch(self, name, job, run, refresh):
        word = json.loads(job.input)["word"]
        key = json.dumps([self.version, name, word])
        if key not in self.pending:
            task = asyncio.create_task(self._load(key, job, run, refresh))
            self.pending[key] = task
            task.add_done_callback(lambda done: self.pending.pop(key, None))
        return await asyncio.shield(self.pending[key])

    async def _load(self, key, job, run, refresh):
        if not refresh:
            try:
                hit = await asyncio.to_thread(self._store, key)
                if hit is not None:
                    return validate_entry(hit, job.variants), True, True
            except (sqlite3.Error, OSError, ValueError, TypeError):
                pass
        entry = await run(job)
        try:
            await asyncio.to_thread(self._store, key, entry)
        except (sqlite3.Error, OSError):
            return entry, False, False
        return entry, False, True
