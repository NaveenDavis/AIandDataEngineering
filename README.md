# AI & Data Engineering

A growing portfolio of practical projects and experiments in AI application development, LLMs, agentic systems and data engineering.

## Projects

| Project | Overview | Stack |
|---|---|---|
| [ReelVault](./ReelVault/README.md) | A Chrome extension that organizes saved Instagram Reels and adds AI-powered analysis, embeddings and semantic search. | React, TypeScript, Chrome Extensions, Dexie, FastAPI, Gemini, LangChain |
| [MCP](./MCP/README.md) | Hands-on MCP server/client implementation and multi-agent orchestration examples. | Python, FastMCP, LangGraph, OpenAI |

## Repository structure

```text
AIandDataEngineering/
├── ReelVault/
│   ├── ai-service/
│   ├── public/
│   ├── src/
│   ├── package.json
│   ├── vite.config.ts
│   └── README.md
├── MCP/
│   ├── client/
│   ├── server/
│   ├── multi_agent/
│   └── README.md
├── .gitignore
└── README.md
```

## Getting started

Each project is self-contained and has its own README with prerequisites, setup steps, architecture and implementation notes.

- **[ReelVault](./ReelVault/README.md):** browser extension and AI-powered Reel knowledge library.
- **[MCP](./MCP/README.md):** Model Context Protocol fundamentals, tool integration and agent orchestration.

## Engineering principles

- Keep projects isolated with clear ownership and setup instructions.
- Document architecture, dependencies and environment configuration.
- Keep secrets and generated artifacts out of version control.
- Prefer practical, reproducible examples and incremental improvements.

## Security

Never commit API keys, credentials, access tokens or local `.env` files. Use the provided `.env.example` templates, treat external content and model/tool output as untrusted input, and add authentication, restrictive CORS, rate limiting and HTTPS before exposing local services publicly.

---

Maintained by [Naveen Davis](https://github.com/NaveenDavis).
