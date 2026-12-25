# ReelVault

**ReelVault** is a local-first Chrome extension that collects saved Instagram Reels and turns them into a searchable personal knowledge library. It combines a React + TypeScript extension dashboard with a Python FastAPI AI service.

## Features

- Detects saved Reels on Instagram's Saved page and sends their URL, caption and thumbnail metadata to the extension background worker.
- Stores Reel metadata locally in the browser using Dexie (IndexedDB).
- Automatically analyzes captions with Gemini to generate categories, tags, summaries and confidence scores.
- Generates text embeddings and supports semantic search with expanded query phrasing and cosine-similarity ranking.
- Includes an "Ask Your Reels" experience that answers questions using the saved Reel context supplied by the extension.
- Provides library, insights and chat views, with favorites and category filtering.

## Architecture

```text
Instagram Saved page
       |
       v
Content script (src/content/instagram.ts)
       |
       v
Chrome background service worker (src/background.ts)
       |
       v
Dexie / IndexedDB (src/database/db.ts)
       |
       +----------------------------+
       |                            |
       v                            v
React + TypeScript dashboard     FastAPI AI service
(src/App.tsx)                    (ai-service/app)
       |                            |
       +---- HTTP localhost --------+
                                    |
                                    v
                           Gemini chat + embeddings
```

The extension is local-first: Reel metadata and generated embeddings are stored in the browser database. The Python service provides AI analysis, embedding generation, query expansion and context-grounded chat.

## Technology stack

| Area | Technologies |
|---|---|
| Browser extension | Chrome Extension Manifest V3, CRXJS |
| Frontend | React, TypeScript, Vite |
| Local persistence | Dexie, IndexedDB |
| AI API | Python, FastAPI, Pydantic |
| LLM and embeddings | Google Gemini via LangChain integrations |
| Search | Embeddings, cosine similarity, query expansion |

## Repository structure

```text
ReelVault/
├── ai-service/
│   ├── app/
│   │   ├── ai_service.py
│   │   ├── main.py
│   │   └── schemas.py
│   ├── .env.example
│   ├── requirements.txt
│   └── test_gemini.py
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── content/instagram.ts
│   ├── database/db.ts
│   ├── services/aiService.ts
│   ├── App.tsx
│   ├── App.css
│   ├── background.ts
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── package-lock.json
└── vite.config.ts
```

## Run locally

### 1. Frontend / Chrome extension

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
```

The extension build output is generated in `dist/`. Load the generated extension in Chrome using `chrome://extensions` and **Load unpacked** after enabling Developer mode.

### 2. AI service

Open a second terminal:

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

Install Python dependencies:

```bash
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Start the API:

```bash
uvicorn app.main:app --reload
```

Health check: `http://127.0.0.1:8000/health`

API documentation: `http://127.0.0.1:8000/docs`

The frontend currently calls the AI service at `http://127.0.0.1:8000`.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Service health |
| POST | `/api/v1/reels/analyze` | Generate categories, tags, summary and confidence |
| POST | `/api/v1/reels/embeddings` | Generate an embedding for text |
| POST | `/api/v1/search/embedding` | Expand a search query and generate its embedding |
| POST | `/api/v1/chat/ask` | Answer a question using supplied saved-Reel context |

## Security and privacy

- Keep `.env` files and API keys out of version control. Only `.env.example` belongs in this repository.
- The AI service is configured for local development. Before deployment, restrict CORS origins, add authentication/rate limits, and configure HTTPS.
- Reel captions and metadata are user-provided external content. Treat them as untrusted input.
- The extension reads content from Instagram's Saved page; it does not claim to bypass Instagram access controls.

## Current scope

This repository reflects the project source supplied for publication. Generated build output, dependency environments and local secrets are intentionally excluded. The project has not been independently run or tested as part of this repository upload.

---
A personal project exploring browser extensions, local-first storage and practical LLM integration.
