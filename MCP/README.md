# MCP (Model Context Protocol) — Hands-on Learning

A practical Python project demonstrating how an AI application connects to tools through the **Model Context Protocol (MCP)**, and how multiple agents can coordinate using LangGraph.

## What you will learn

1. Build and run an MCP server.
2. Connect an MCP client to the server over stdio.
3. Discover tools dynamically and invoke them through an LLM agent.
4. Coordinate specialist agents with a supervisor.

## Architecture

```text
User
 |
 v
LangGraph Agent (Host + MCP Client)
 |
 | MCP over stdio
 v
Local MCP Server
 |-- calculate
 |-- search_notes
 |-- get_profile
```

## Project structure

```text
MCP/
├── server/main.py
├── client/main.py
├── multi_agent/supervisor.py
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.11+
- An OpenAI API key for the LLM-backed examples

## Setup

Run these commands from the `MCP` directory:

```bash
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

Copy `.env.example` to `.env` and set your own API key. Never commit `.env`.

## Run the MCP client

```bash
python client/main.py
```

The client launches the local MCP server as a subprocess, discovers its tools, and makes them available to a LangGraph ReAct agent. Try:

- "What tools can you use?"
- "Calculate 125 multiplied by 8."
- "Search my notes for Spring Boot."
- "Show my developer profile."

## Run the multi-agent supervisor

```bash
python multi_agent/supervisor.py
```

The supervisor routes questions to Java, AI or software architecture specialists. This example focuses on agent delegation and orchestration; the MCP-connected tool-calling flow is demonstrated separately in `client/main.py`.

## Key concepts

| Concept | Meaning |
|---|---|
| MCP server | Publishes tools and their input schemas |
| MCP client | Connects to an MCP server and discovers tools |
| stdio transport | Communication over the launched process's standard input/output |
| Tool discovery | Client obtains the server's available tool definitions |
| Tool invocation | Client forwards an agent's tool call to the MCP server |
| ReAct agent | Reasons about a request and chooses tools when needed |
| Supervisor | Routes work among specialist agents |

## MCP host vs client vs server

- **MCP host:** The AI application containing the model and managing interactions. Here, it is the LangGraph application.
- **MCP client:** The protocol component inside the host that maintains a connection to an MCP server.
- **MCP server:** The program exposing tools, resources or prompts. Here, it is `server/main.py`.

A third-party application integration may already provide its own host and client. You generally build or configure the server for the system you want to expose; you do not automatically need to build a separate host/client yourself.

## Security notes

- Store API keys in environment variables.
- Do not expose sensitive data through tools.
- Validate tool arguments and restrict filesystem/network access in real deployments.
- Treat tool output as untrusted input.
- Review external MCP servers and use least-privilege credentials.

## Troubleshooting

- **Server fails to start:** Run commands from the `MCP` directory and confirm the virtual environment is active.
- **Missing API key:** Check that `.env` exists and contains `OPENAI_API_KEY=...`.
- **Import errors:** Reinstall dependencies with the same Python interpreter used to run the scripts.
- **No tools discovered:** Check the server command and stdio transport. Do not print debug logs to stdout; use stderr.

---
Built as a hands-on MCP, LangGraph and agent-orchestration learning project.
