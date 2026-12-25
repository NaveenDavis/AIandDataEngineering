# ReelVault AI Service

The ReelVault AI service is a Python REST API that powers caption analysis, embedding generation, semantic-search query expansion and question answering over saved-Reel context.

It is built with **FastAPI**, **Pydantic**, **LangChain** and **Google Gemini**.

## Responsibilities

- Analyze an Instagram Reel caption and return structured categories, tags, a summary and confidence score.
- Generate text embeddings for saved-Reel content.
- Expand a user's search query into closely related phrases and generate a query embedding.
- Answer questions using the saved-Reel context supplied by the extension.

The service does not own the Reel library. The extension stores Reel data locally in the browser and sends the relevant context to this API when AI functionality is needed.

## Architecture

```text
React + TypeScript Chrome Extension
              |
              | HTTP / JSON
              v
        FastAPI application
              |
              v
       AI service layer
          /       \
         v         v
   Gemini LLM   Gemini Embeddings
         |
         v
 Structured analysis, query expansion
 and context-grounded answers
```

## Project structure

```text
ai-service/
├── app/
│   ├── __init__.py
│   ├── ai_service.py   # Gemini and LangChain operations
│   ├── main.py         # FastAPI application and routes
│   └── schemas.py      # Pydantic request/response models
├── .env.example
├── requirements.txt
├── test_gemini.py
└── README.md
```

## Requirements

- Python 3.10 or later
- A Google Gemini API key
- pip

## Local setup

Run the following commands from the repository root.

### 1. Create and activate a virtual environment

```bash
cd ai-service
python -m venv .venv
```

**Windows PowerShell**

```powershell
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
source .venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and add your own API key:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The model value above reflects the default configured in `app/ai_service.py`. Use a model name currently available to your Gemini API account if that default is unavailable.

**Never commit the `.env` file or share your API key.**

### 4. Start the API

From inside `ai-service/` with the virtual environment activated:

```bash
uvicorn app.main:app --reload
```

The API will be available at:

- Base URL: http://127.0.0.1:8000
- Health check: http://127.0.0.1:8000/health
- Interactive API docs: http://127.0.0.1:8000/docs

## API reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Service welcome message |
| GET | `/health` | Health and version status |
| POST | `/api/v1/reels/analyze` | Analyze a Reel caption |
| POST | `/api/v1/reels/embeddings` | Generate a text embedding |
| POST | `/api/v1/search/embedding` | Expand a search query and generate its embedding |
| POST | `/api/v1/chat/ask` | Answer a question using supplied Reel context |

FastAPI's interactive documentation at `/docs` provides the request and response schemas.

## Implementation notes

- `main.py` defines the HTTP routes, request validation and response handling.
- `schemas.py` contains Pydantic models shared by the API and AI service.
- `ai_service.py` initializes Gemini chat and embedding models and implements the AI workflows.
- The chat workflow is designed to answer from supplied saved-Reel context and explicitly report when that context is insufficient.

## Security and deployment considerations

The current FastAPI configuration allows requests from any origin for local development. Before deployment:

1. Replace wildcard CORS with the exact trusted extension or application origins.
2. Add authentication and request-rate limits.
3. Store secrets in a managed secret store or secure environment configuration.
4. Use HTTPS and appropriate network restrictions.
5. Treat Reel captions and retrieved context as untrusted data.
6. Avoid logging API keys, private captions or sensitive user data.

## Troubleshooting

| Problem | What to check |
|---|---|
| Missing API key | Confirm `.env` exists in `ai-service/` and contains `GEMINI_API_KEY`. |
| Model not found | Verify the configured model identifier is available to your Gemini API account. |
| Import error | Activate the correct virtual environment and reinstall `requirements.txt`. |
| Port already in use | Stop the other process or start Uvicorn on another port. |
| Frontend cannot connect | Confirm the API is running at `http://127.0.0.1:8000` and check browser/network errors. |

---

Part of the [AI & Data Engineering](../README.md) repository.
