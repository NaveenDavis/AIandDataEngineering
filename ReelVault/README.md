# ReelVault

**ReelVault** is a local-first Chrome extension that turns saved Instagram Reels into a searchable personal knowledge library. It combines a React and TypeScript browser extension with a Python FastAPI service for AI-powered content understanding.

## Features

- Detects saved Reels on Instagram's Saved page and captures available metadata.
- Stores Reel metadata locally in the browser using Dexie and IndexedDB.
- Uses Google Gemini to generate categories, tags, summaries and confidence scores.
- Generates text embeddings and supports semantic search with query expansion.
- Provides an **Ask Your Reels** experience using saved-Reel context.
- Includes library, insights and chat views, with favorites and category filtering.

## Architecture

```text
Instagram Saved page
        |
        v
Content script (src/content/instagram.ts)
        |
        v
Chrome background worker (src/background.ts)
        |
        v
Dexie / IndexedDB (src/database/db.ts)
        |
        +-------------------------------+
        |                               |
        v                               v
React + TypeScript dashboard       FastAPI AI service
(src/App.tsx)                      (ai-service/app)
        |                               |
        +--------- HTTP / JSON ---------+
                                        |
                                        v
                              Gemini chat + embeddings
```

The extension stores Reel data in the browser. The Python service handles AI analysis, embedding generation, search-query expansion and context-grounded question answering.

## Technology stack

| Area | Technologies |
|---|---|
| Browser extension | Chrome Extension Manifest V3, CRXJS |
| Frontend | React, TypeScript, Vite |
| Local persistence | Dexie, IndexedDB |
| Backend API | Python, FastAPI, Pydantic |
| LLM and embeddings | Google Gemini, LangChain integrations |
| Retrieval | Text embeddings, query expansion, cosine similarity |

## Project structure

```text
ReelVault/
├── ai-service/
│   ├── app/
│   │   ├── ai_service.py
│   │   ├── main.py
│   │   └── schemas.py
│   ├── .env.example
│   ├── requirements.txt
│   ├── test_gemini.py
│   └── README.md
├── public/
├── src/
│   ├── content/
│   ├── database/
│   ├── services/
│   ├── App.tsx
│   └── background.ts
├── index.html
├── package.json
├── package-lock.json
├── vite.config.ts
└── README.md
```

## Run locally

### 1. Frontend and Chrome extension

Requirements: Node.js and npm.

From the `ReelVault/` directory:

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

The extension build output is generated in `dist/`. To load a built extension, open `chrome://extensions`, enable Developer mode and select **Load unpacked**, then choose the generated build directory.

### 2. Python AI service

Open a second terminal and move into the service directory:

```bash
cd ai-service
python -m venv .venv
```

Activate the environment:

**Windows PowerShell**
```powershell
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set your Gemini API key. Then start the service:

```bash
uvicorn app.main:app --reload
```

- Health check: http://127.0.0.1:8000/health
- Interactive API documentation: http://127.0.0.1:8000/docs

The frontend currently connects to the AI service at `http://127.0.0.1:8000`.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Service health |
| POST | `/api/v1/reels/analyze` | Analyze a Reel caption |
| POST | `/api/v1/reels/embeddings` | Generate a text embedding |
| POST | `/api/v1/search/embedding` | Expand a query and generate its embedding |
| POST | `/api/v1/chat/ask` | Answer using supplied saved-Reel context |

## Security and privacy

- Keep `.env` files and API keys out of version control.
- The current AI service configuration is intended for local development. Before deployment, restrict CORS, add authentication and rate limits, and configure HTTPS.
- Treat Reel captions, metadata and model output as untrusted content.
- The extension reads content from Instagram's Saved page; it does not claim to bypass Instagram access controls.

## Current scope

Generated build output, dependency environments and local secrets should not be committed. This repository documents the supplied project source; it has not been independently run or tested as part of this repository organization.

---

Part of [AI & Data Engineering](../README.md).
