# AI & Data Engineering

A curated collection of practical projects, experiments and implementation notes focused on **Artificial Intelligence, LLM application development, agentic systems and data engineering**.

This repository is intended to be both a hands-on engineering portfolio and a continuously evolving learning workspace. Each project is maintained in its own directory with a dedicated guide, setup instructions and implementation details.

## Projects

| Project | Description | Technologies |
|---|---|---|
| [ReelVault](#reelvault) | A local-first Chrome extension that organizes saved Instagram Reels and adds AI-powered analysis and semantic search. | React, TypeScript, Chrome Extension APIs, Dexie, Python, FastAPI, Gemini, LangChain |
| [MCP](./MCP/README.md) | Hands-on implementation of MCP servers, clients, tool discovery and multi-agent orchestration. | Python, MCP, FastMCP, LangGraph, OpenAI |

## ReelVault

ReelVault turns saved Instagram Reels into a searchable personal knowledge library. The browser extension captures Reel metadata from the Instagram Saved page, stores it locally and communicates with a Python AI service for analysis, embeddings and question answering.

**Highlights**
- Detects saved Reels from Instagram's Saved page.
- Stores metadata in the browser using IndexedDB through Dexie.
- Uses Gemini to generate categories, tags, summaries and confidence scores.
- Generates embeddings and supports semantic search with query expansion.
- Includes an Ask Your Reels experience grounded in saved-Reel context.
- Separates browser UI and local persistence from AI processing.

**Project guide:** [ReelVault README](./README.md)  
**AI service guide:** [AI service README](./ai-service/README.md)

## MCP — Model Context Protocol

A practical Python implementation showing how an AI application connects to external tools through MCP. It includes a local MCP server, an MCP client integrated with a LangGraph agent, and a separate supervisor example for specialist-agent delegation.

**Topics covered**
- MCP host, client and server responsibilities.
- Tool registration, discovery and invocation.
- stdio transport.
- LLM-powered tool use with LangGraph.
- Multi-agent routing and orchestration.

**Project guide:** [MCP README](./MCP/README.md)

## Repository layout

```text
AIandDataEngineering/
├── MCP/
│   ├── client/
│   ├── multi_agent/
│   ├── server/
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
├── ai-service/
│   ├── app/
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
├── .gitignore
├── package.json
├── package-lock.json
├── vite.config.ts
└── README.md
```

The ReelVault Chrome extension frontend currently lives at the repository root, alongside its `ai-service/` backend. The MCP implementation is isolated under `MCP/`.

## Getting started

Each project has its own setup instructions. Start with the relevant project guide:

- [ReelVault — frontend and extension setup](./README.md#run-reelvault-locally)
- [ReelVault — Python AI service](./ai-service/README.md)
- [MCP — Python setup and examples](./MCP/README.md)

### ReelVault quick start

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Build the extension:

```bash
npm run build
```

For the AI backend, follow the [AI service setup guide](./ai-service/README.md).

## Engineering principles

- **Project separation:** keep independent experiments and services in clearly named directories.
- **Reproducibility:** document prerequisites, environment variables and commands.
- **Security:** never commit API keys, credentials, local databases or virtual environments.
- **Clarity:** prefer focused project READMEs over one large set of mixed instructions.
- **Practical learning:** demonstrate concepts through runnable, understandable examples.

## Security

- Never commit `.env` files, API keys, access tokens or private credentials.
- Use the supplied `.env.example` files as templates and provide your own local values.
- Treat third-party content and model/tool output as untrusted input.
- Before exposing local services publicly, configure restrictive CORS, authentication, rate limiting and HTTPS.

## Status

This is an evolving portfolio and learning repository. Project capabilities and setup instructions are documented in their respective READMEs. Examples are provided for learning and may require dependency or model configuration updates as upstream libraries evolve.

---

Maintained by [Naveen Davis](https://github.com/NaveenDavis).
