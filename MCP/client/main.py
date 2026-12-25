"""LangGraph agent acting as an MCP host/client for the local server."""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_mcp_adapters.client import MultiServerMCPClient
from langgraph.prebuilt import create_react_agent

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


async def main() -> None:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is missing. Add it to MCP/.env.")

    server_script = Path(__file__).resolve().parents[1] / "server" / "main.py"
    client = MultiServerMCPClient(
        {
            "learning_tools": {
                "command": sys.executable,
                "args": [str(server_script)],
                "transport": "stdio",
            }
        }
    )

    tools = await client.get_tools()
    print("Discovered MCP tools:", [tool.name for tool in tools])

    model = init_chat_model("openai:gpt-4.1-mini", api_key=api_key, temperature=0)
    agent = create_react_agent(
        model,
        tools,
        prompt=(
            "You are a helpful Java and AI learning assistant. "
            "Use the available MCP tools when relevant. "
            "Explain which tool you used and summarize its result."
        ),
    )

    print("\nAsk a question (type 'exit' to quit).")
    while True:
        query = input("\nYou: ").strip()
        if query.lower() in {"exit", "quit"}:
            break
        if not query:
            continue
        result = await agent.ainvoke({"messages": [{"role": "user", "content": query}]})
        print("\nAssistant:", result["messages"][-1].content)


if __name__ == "__main__":
    asyncio.run(main())
