import csv
import json
import re
from collections import defaultdict
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

POS = {"r": "adv.", "s": "adj.", "a": "adj.", "n": "n.", "v": "v."}
ENGLISH_OVERRIDES = {
    # The source gloss incorrectly restricts this adverb to negative statements.
    "hitherto": "adv. up to now or up to a particular time in the past",
}


def english_senses(key, raw):
    result = []
    for line in ENGLISH_OVERRIDES.get(key, raw).split("\\n"):
        line = line.strip()
        if not line:
            continue
        # A bare "a" can also be an article. Only expand unambiguous codes.
        match = re.match(r"^(a\.|[nrsv]\.?)\s+(.+)$", line)
        if match:
            line = POS[match[1][0]] + " " + match[2]
        result.append(line)
    return result


def load(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8-sig"))


def normalize(s):
    return re.sub("[^a-z0-9']+", " ", s.lower().replace("’", "'")).strip()


def forms(key, exchange):
    values = [key]
    for pair in exchange.split("/"):
        kind, _, value = pair.partition(":")
        if value and kind in ("3", "d", "p", "i", "s", "r", "t"):
            values.append(value.lower())
    if key.startswith("have "):
        values.extend(v + key[4:] for v in ["had", "has", "having"])
    if key == "saving account":
        values.append("savings account")
    return list(dict.fromkeys(values))


class Corpus:
    def __init__(self):
        self.index = defaultdict(list)
        with (ROOT / "cmn.txt").open(encoding="utf-8") as f:
            for line in f:
                row = line.strip().split("\t")
                if len(row) != 3 or len(row[0]) > 180:
                    continue
                phrase, zh, credit = row
                key = normalize(phrase)
                item = (key, phrase, zh, credit)
                for token in set(key.split()):
                    self.index[token].append(item)

    def matches(self, variants):
        hits = {}
        for variant in variants:
            term = normalize(variant)
            if not term:
                continue
            pool = min((self.index.get(t, []) for t in term.split()), key=len)
            for key, phrase, zh, credit in pool:
                if key != term and f" {term} " in f" {key} ":
                    hits.setdefault(
                        key, {"phrase": phrase, "interpretation": zh, "credit": credit}
                    )
        seen = []
        for key in sorted(hits, key=lambda s: abs(len(s) - 50)):
            tokens = set(key.split())
            if any(len(tokens & t) > 0.75 * max(len(tokens), len(t)) for t in seen):
                continue
            seen.append(tokens)
            yield hits[key]
            if len(seen) == 12:
                return


class Lexicon:
    def __init__(self):
        self.corpus = Corpus()
        self.ipa = load("backend/ipa.json")
        self.extras = load("backend/extras.json")
        self.lessons = load("lessons.json")
        self.words = {}
        with (ROOT / "node_modules/ecdict/assets/ecdict.csv").open(
            encoding="utf-8", newline=""
        ) as f:
            rows = csv.reader(f)
            next(rows)
            for row in rows:
                if len(row) > 10 and row[3]:
                    self.words[row[0].lower()] = (
                        row[1],
                        row[3].replace("\\n", "\n"),
                        row[2],
                        row[6],
                        row[7],
                        row[10],
                    )

    def entry(self, word):
        k = word.lower()
        ipa, meaning, *_ = self.words.get(k, ("", ""))
        return {
            "word": word,
            "phonetic": self.ipa.get(k, ipa),
            "meaning": self.extras.get(k, meaning),
        }

    def variants(self, word):
        k = word.lower()

        def inflections(key):
            row = self.words.get(key)
            return forms(key, row[5] if row else "")

        values = inflections(k)
        head, space, rest = k.partition(" ")
        if space:
            values.extend(v + " " + rest for v in inflections(head))
        return list(dict.fromkeys(values))

    def lookup(self, word):
        k = word.lower()
        _, _, en, oxford, tags, exchange = self.words.get(k, ("",) * 6)
        variants = self.variants(k)
        return dict(
            **self.entry(word),
            forms=variants,
            english=english_senses(k, en),
            oxford=oxford,
            tags=tags,
            exchange=exchange,
            lesson=self.lessons.get(k),
            corpus=list(self.corpus.matches(variants)),
        )


@cache
def dictionary():
    return Lexicon()
