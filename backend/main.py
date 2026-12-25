import asyncio
import base64
import json
import os
import subprocess
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Query, Request
from fastapi.responses import JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles

from .cloud import MaiMemo
from .lexicon import ROOT, dictionary
from .models import Tutor

load_dotenv(ROOT / ".env")
PORT = int(os.getenv("PORT", "3210"))
DIST = ROOT / "dist"


@asynccontextmanager
async def lifespan(app):
    app.state.lex = dictionary()
    async with httpx.AsyncClient(trust_env=False, follow_redirects=False) as client:
        app.state.cloud = MaiMemo(client, app.state.lex)
        app.state.tutor = Tutor(client, lexicon=app.state.lex)
        yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


def error(message, code=400):
    return JSONResponse({"error": message}, status_code=code)


@app.middleware("http")
async def guard(req: Request, next_call):
    h = req.headers
    host = h.get("host")
    valid = {f"{name}:{p}" for p in (PORT, 5173) for name in ["localhost", "127.0.0.1"]}
    if host not in valid or h.get("sec-fetch-site") not in (
        None,
        "same-origin",
        "none",
    ):
        return error("仅限本机", 403)
    if req.method == "POST":
        if (
            h.get("content-type", "").split(";")[0] != "application/json"
            or int(h.get("content-length") or 0) > 16000
        ):
            return error("请求格式无效")
        if req.url.path != "/api/voice":
            flag = "confirm" if req.url.path == "/api/commit" else "translate"
            if h.get("origin") != "http://" + host or h.get("x-wordorbit") != flag:
                return error("请求未确认", 403)
    res = await next_call(req)
    res.headers["Cache-Control"] = "no-store"
    res.headers["Content-Security-Policy"] = (
        "default-src 'self'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
    )
    return res


@app.exception_handler(httpx.HTTPError)
@app.exception_handler(ValueError)
@app.exception_handler(KeyError)
async def failed(request, exc):
    return error("暂时无法连接墨墨", 502)


@app.get("/api/today")
async def today():
    return await app.state.cloud.today()


@app.get("/api/report")
async def report():
    return await app.state.cloud.report()


@app.get("/api/books")
async def books(offset: int = Query(0, ge=0)):
    result = await app.state.cloud.call(f"notepads?limit=10&offset={offset}")
    return [{"id": r["id"], "title": r["title"]} for r in result["notepads"]]


@app.get("/api/book")
async def book(id: str = Query(pattern="^[a-zA-Z0-9_-]{1,100}$")):
    data = await app.state.cloud.call("notepads/" + id)
    return [
        app.state.lex.entry(i["data"]["word"])
        for i in data["notepad"].get("list", [])
        if i.get("type") == "WORD" and i.get("data", {}).get("word")
    ]


@app.get("/api/word")
async def word(word: str = Query(min_length=1, max_length=100)):
    return await app.state.cloud.word(word.strip())


@app.get("/api/lexicon")
def lexicon(word: str = Query(min_length=1, max_length=100)):
    return app.state.lex.lookup(word.strip())


@app.post("/api/commit")
async def commit(body: dict):
    try:
        return {"ok": await app.state.cloud.commit(body)}
    except (ValueError, KeyError, TypeError, httpx.HTTPError):
        return error("未确认写入结果，请核对内容和墨墨记录后再试。")


@app.post("/api/translate")
@app.post("/api/tutor")
async def coach(req: Request, body: dict):
    if req.url.path == "/api/translate":
        body["task"] = "translate"
    try:
        return await app.state.tutor.ask(body)
    except ValueError:
        return error("请检查英文输入和任务类型。")
    except RuntimeError:
        return error("暂时无法获得有效回答，请检查模型服务或稍后重试。", 503)


clips = {}
slots = asyncio.Semaphore(3)


def synth(text, slow):
    data = json.dumps(
        {"text": base64.b64encode(text.encode()).decode(), "slow": slow}
    ).encode()
    return subprocess.run(
        [
            "powershell.exe",
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-File",
            str(Path(__file__).with_name("voice.ps1")),
        ],
        input=data,
        capture_output=True,
        timeout=15,
        check=True,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    ).stdout


@app.post("/api/voice")
async def voice(body: dict):
    text = body.get("text")
    if not isinstance(text, str) or not text.strip() or len(text) > 600:
        return error("请检查朗读内容")
    key = text, body.get("slow") is True
    async with slots:
        if key not in clips:
            try:
                wav = await asyncio.to_thread(synth, *key)
            except (OSError, subprocess.SubprocessError):
                return error("请检查 Microsoft Zira Desktop", 503)
            if not wav.startswith(b"RIFF") or len(wav) > 6 * 1024 * 1024:
                return error("语音生成失败", 503)
            clips[key] = wav
            while sum(map(len, clips.values())) > 24 * 1024 * 1024:
                clips.pop(next(iter(clips)))
        return Response(clips[key], media_type="audio/wav")


@app.get("/evolution.html")
@app.get("/evolution")
def evolution():
    return RedirectResponse("/#evolution")


if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True))

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=PORT, access_log=False)
