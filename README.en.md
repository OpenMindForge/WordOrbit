# WordOrbit

[简体中文](README.md) · English · [Architecture and GoF pattern map](docs/ARCHITECTURE.md)

WordOrbit is a personal English study app for Chinese speakers. Start with your daily MaiMemo list, see how a word changes meaning across sentences, listen to it, and use it in a sentence of your own. The dictionary, curated lessons, favorites and branching story work without a MaiMemo account. The interface is in Chinese.

[![WordOrbit product tour · click for the full video](video/WordOrbit-preview.gif)](https://github.com/OpenMindForge/WordOrbit/raw/refs/heads/main/video/WordOrbit.mp4)

**[Download the full tour (MP4)](https://github.com/OpenMindForge/WordOrbit/raw/refs/heads/main/video/WordOrbit.mp4)** · 2 min 49 sec · 1080p · [Chinese subtitles](video/WordOrbit.zh-CN.srt) · [Cover](video/WordOrbit-cover.jpg)

The silent preview runs for 12 seconds. The full tour uses demo data, Mandarin narration and spoken English examples to walk through a study session from lookup to review.

[Study dashboard](http://127.0.0.1:3210/#today) · [Interactive project history](http://127.0.0.1:3210/#evolution) · Both links require the local server.

**Try the latest features** — Search for `forge`, compare the local entry with the [AI dictionary](#ai-dictionary), then open 场景例句 to explore different uses. Automatic AI lookup is on by default. To use local Qwen only, open the avatar menu and enable **AI 仅用本机** before your first lookup.

## Installation

Use PowerShell in the project root. The tested environment uses Windows, Python 3.13.9 in the Conda environment `llm_env` and a Chromium browser. Use Python 3.11+ and preferably Node.js 22. Initialize Conda for PowerShell before activation.

```powershell
# Only if the environment does not exist
# conda create -n llm_env python=3.13
conda activate llm_env
python -c "import sys; print(sys.executable)"
python -m pip install -r requirements.txt
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm start
```

Vite builds the single-page application. The start script then runs `python -m backend.main`. Wait for Uvicorn to start listening before opening the dashboard. Startup includes indexing a large dictionary and parallel corpus. Keep `node_modules` after the build because Python reads `node_modules/ecdict/assets/ecdict.csv` directly. Press Ctrl+C to stop the server.

### Configuration

Edit `.env` at the repository root and restart the Python process. Existing environment variables take precedence. Keep credentials out of frontend code, screenshots and version control.

| Variable | Purpose | Default when absent |
| --- | --- | --- |
| `MAIMEMO_TOKEN` | Personal MaiMemo API token | Local dictionary and practice remain available |
| `TELEAI_API_KEY` | TeleAI Xing4.1-Preview access | Attempt local Qwen |
| `PORT` | Python listener | 3210 |
| `WORDORBIT_OLLAMA_PORT` | Port of the local Ollama server | 11434 |

### Optional local inference

Ollama must serve `qwen3:14b` on the same machine. If it already runs on 11434, leave the default port unchanged. If Windows reserves that port, you can use **21434** instead. To reproduce the alternate configuration, set `WORDORBIT_OLLAMA_PORT=21434` in `.env` and run the following in a separate PowerShell window.

```powershell
$env:OLLAMA_HOST = "127.0.0.1:21434"
ollama serve
```

Set the same `OLLAMA_HOST` in a second terminal and check `ollama list`. Run `ollama pull qwen3:14b` only if the model is missing. Allow enough disk space and memory for the model. A cold start may take longer than subsequent translations. The web server does not start Ollama automatically.

## A study session

1. **Choose a word.** The Today tab reads the ordered study list and progress from MaiMemo. If it is empty, open the featured word or search for `forge`. Compare forging a signature with forging a key or a bond.
2. **Read in context.** Details can include pronunciation, Chinese senses, English definitions, inflections, exam labels, collocations and personal notes. Examples come from your account, curated lessons and a corpus of 32,027 English–Chinese pairs. The local index searches inflected forms, filters near duplicates and returns up to 12 corpus matches. Hide translations before testing your understanding.
3. **Listen and recall.** Use Microsoft Zira Desktop on Windows for normal or slow US English speech. Fill a gap using the form actually heard or seen, spell a word from audio, or write a sentence and assess your answer. The latest unsuccessful attempt puts a word in the retry list.
4. **Select English text.** Double-click a word to look it up locally. Drag across a phrase or sentence to see a translation. Phrases and sentences use Xing first. If inference fails, existing translations and local phrase entries can still be displayed. Select at most 600 characters. Escape closes the popup without discarding an exercise.
5. **Explore.** Follow the clues in the lunar radio story to reach four endings. Pin useful sentences and turn them into a listening puzzle. Reorder fragments and undo individual moves. The AI story tool combines up to three study words into a short bilingual reading.
6. **Review progress.** The 28-day calendar reflects practice in this browser. The seven-day forecast uses Beijing dates and up to 1,000 MaiMemo records. The difficult-word query requests up to 50 items. Partial upstream failures can leave sections unavailable.
7. **Explore the timeline.** The history tab shares the dashboard navigation and covers eleven chapters spanning flashcards, speech, examples, exercises, analytics, word lookup, exploration, translation, coaching, architecture and the AI dictionary. Choose a chapter in the sidebar or swipe through the mobile chapter list, start automatic playback or filter with `AI 例句 | 朗读`. Spaces mean AND and the vertical bar means OR. Chapters describe feature progression without claiming precise release dates.

<details>
<summary>View the timeline and Explore screenshots</summary>

![Interactive timeline](docs/images/timeline.png)
![Explore page](docs/images/explore.png)

</details>

## Where word details come from

Base entries from the local dictionary and MaiMemo load independently of the AI panel. Personal MaiMemo definitions appear in their own section.

| Section | Default sources |
| --- | --- |
| Context examples | Personal MaiMemo examples, [curated lessons](lessons.json), examples on the card and local Tatoeba pairs, in that order. The app deduplicates the English sentences and shows the first three with an option to expand. |
| Core meanings | The featured word or current card takes priority. Local lookups apply [curated overrides](backend/extras.json) before using the Chinese meanings in ECDICT. |
| English definitions | ECDICT with [local corrections](backend/lexicon.py) for selected entries. AI definitions appear in a separate panel. |

**Reading English definitions** — Both word details and expanded selection popups show one sense per row with separate part-of-speech labels. Select `house` in an example and choose 展开释义与例句 to see the first three English senses. For `hitherto`, the dictionary code `r` appears as `adv.` and the corrected definition covers the period up to now or a point in the past. The word also occurs in affirmative sentences.

Requesting scenario examples or close reading invokes the AI coach separately. The app labels generated results with their provider and preserves the dictionary entry.

## AI dictionary

Search for **forge**. The original entry appears first. A separate panel offers four views.

- **Bilingual senses** show the two leading meanings first. Expand the remaining senses and listen to plain English definitions.
- **Scenarios** let you compare examples, listen, save sentences or request a close reading.
- **Usage** covers collocations with bilingual examples, near-synonym contrasts and common errors.
- **Memory and vocabulary** covers word formation, mnemonics and links to derivatives, synonyms, antonyms and related expressions.

Automatic lookup is enabled by default. On a cache miss, eligible English words and phrases may be sent to Xing at a cost. The dictionary request excludes account data, notes and study records. Open the avatar menu to disable automatic lookup or enable local-only inference. Regenerating bypasses the cache and retains the visible result if the request fails. Verify model-generated frequency rankings and linguistic claims against reliable references.

## AI and privacy

| Tool | Input | Output |
| --- | --- | --- |
| Selection translation | English phrase or sentence | Chinese translation and source |
| Context examples | Target word | Three bilingual scenarios |
| Close reading | Word and sentence | Meaning, syntax, usage and another example |
| Writing review | Word and your sentence | Correction, reason, alternative and advice |
| Micro-story | One to three words | Title and three to five bilingual lines |

Xing4.1-Preview gets the first attempt. Translation has a 12-second remote timeout while dictionary requests have 45 seconds and other tasks have 24 seconds. Each task switches to Qwen after three consecutive Xing failures, including the initial attempt. Retries wait 0.35 and 0.9 seconds. Network errors, timeouts, truncated responses and invalid output count as failures. Success stops retries. The next task prefers Xing again. Without a key the server goes directly to Qwen with a 120-second timeout for dictionary entries and 60 seconds for other tasks. Each engine caches up to 100 successful results in memory. Results identify the provider. Treat generated text as study guidance and check uncertain claims.

**Remote calls can incur charges.** Selected English phrases and sentences are sent automatically to TeleAI. Coaching requests include the submitted study material. For private work, open the avatar menu and enable **AI 仅用本机** before selecting text. This preference applies to inference only. Account synchronization and word details may still contact MaiMemo.

The browser stores favorites, up to 5,000 practice events, 100 recent writing samples, pinned sentences, story progress and preferences in localStorage. Different browsers, hostnames and ports use separate storage. Clearing site data removes those records. Up to 2,000 validated dictionary entries persist in `.local/dictionary.sqlite3`, keyed by version, provider and term. Stop the server before deleting this file to clear cached entries. Other inference and audio caches disappear on restart.

MaiMemo changes require a preview and confirmation. The app can add a word, advance study, create a note or example, or create an unpublished notebook. Local self-assessment stays in the browser. Check your account before retrying a timed-out write. The app targets one local user and has no multi-user authentication. Keep it on loopback.

## Development and verification

```powershell
# Terminal 1
conda activate llm_env
npm run backend

# Terminal 2
npm run frontend
```

Open the [Vite dashboard](http://127.0.0.1:5173/) or [timeline](http://127.0.0.1:5173/#evolution). Vite proxies `/api` to Python. Restart Python after backend changes. Rebuild for the production-style listener on port 3210.

```powershell
conda activate llm_env
npm test
npm run build
# With the backend running
Invoke-RestMethod 'http://127.0.0.1:3210/api/lexicon?word=forge'
```

Python unittest covers inference priority, fallback, validation, isolation of request templates, caching, partial account data, dates and write confirmation. Node tests cover timeline search. Tests use simulated external responses and do not write to a live account.

### HTTP reference

| Request | Purpose |
| --- | --- |
| GET `/api/today` | Progress and ordered items |
| GET `/api/lexicon?word=forge` | Local dictionary, lesson and corpus |
| GET `/api/word?word=forge` | Word plus available personal definitions, examples, notes and history |
| GET `/api/books?offset=0` | Ten notebooks per page |
| GET `/api/book?id=…` | Word entries from a notebook |
| GET `/api/report` | Upcoming reviews, difficult words and total |
| POST `/api/voice` | Send text and an optional boolean slow flag for WAV audio |
| POST `/api/translate` | Send text and optional provider for translation, provider and fallback status |
| POST `/api/tutor` | Send task and word, text or words as applicable for dictionary, examples, explain, review or story. Dictionary takes word and optional refresh and reports cached and persisted |
| POST `/api/commit` | Send type, required fields and `confirmed: true` for a write result |

POST requests use JSON. Except for speech, they require an Origin matching the current host and `X-WordOrbit` set to `translate` for inference or `confirm` for account changes. Both `auto` and `xing` prefer Xing. Only `ollama` forces local inference. Allowed write types are add, advance, note, phrase and book. See [cloud.py](backend/cloud.py) for field limits. Invalid requests can return 400 or 422, rejected origins return 403, upstream account failures can return 502 and unavailable inference or speech returns 503.

## Troubleshooting

- **Missing Python modules** — Activate `llm_env`, inspect `sys.executable` and run `python -m pip check`.
- **Missing dictionary or blank page** — Confirm `cmn.txt` and `lessons.json` are present. Run `npm ci` and `npm run build` before restarting Python.
- **Local inference unavailable** — Compare the configured port with Ollama's listener and check the model name. On Windows, inspect reserved ranges with `netsh interface ipv4 show excludedportrange protocol=tcp`.
- **Silent playback** — Check Windows PowerShell, Microsoft Zira Desktop, the playback device and browser permissions. The current synthesizer requires Windows.
- **Stale account data** — Progress is normally cached for 30 seconds, study records for three minutes and ordinary reads for five minutes. Successful writes clear the cache.

## Sources and licensing

[MaiMemo Open API](https://open.maimemo.com/api_bundle.yaml) · [TeleAI documentation](https://www.teleai.com.cn/doc/gWIMlX7SG3URnprakWGF/zBu7z5IBYuEJwcDsFB8g) · [ECDICT](https://github.com/skywind3000/ECDICT) · [Lucide](https://lucide.dev/)

[ManyThings](https://www.manythings.org/anki/) distributes parallel sentences from [Tatoeba](https://tatoeba.org/). Preserve the third column of `cmn.txt` for contributor and sentence attribution under [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/). Dependencies and data retain their respective licenses. This repository has no separate license for the application code.
