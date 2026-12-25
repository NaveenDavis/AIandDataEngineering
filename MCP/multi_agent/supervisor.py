"""A supervisor coordinating Java, AI and architecture specialist agents."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langgraph.prebuilt import create_react_agent
from langgraph_supervisor import create_supervisor

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def main() -> None:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is missing. Add it to MCP/.env.")

    model = init_chat_model("openai:gpt-4.1-mini", api_key=api_key, temperature=0)
    java_agent = create_react_agent(
        model, tools=[], name="java_agent",
        prompt="You are a Java backend specialist. Explain Java, Spring Boot, REST and microservices clearly.",
    )
    ai_agent = create_react_agent(
        model, tools=[], name="ai_agent",
        prompt="You are an AI specialist. Explain LLMs, RAG, embeddings, MCP and agents clearly.",
    )
    architecture_agent = create_react_agent(
        model, tools=[], name="architecture_agent",
        prompt="You are a software architect. Explain system design, trade-offs and backend architecture.",
    )

    workflow = create_supervisor(
        agents=[java_agent, ai_agent, architecture_agent],
        model=model,
        prompt=(
            "You supervise a learning assistant for a Java backend developer. "
            "Route Java questions to java_agent, AI/MCP/RAG questions to ai_agent, "
            "and system design questions to architecture_agent. "
            "For mixed questions, delegate to relevant agents and synthesize a concise answer."
        ),
        add_handoff_back_messages=True,
        output_mode="full_history",
    ).compile()

    query = input("Ask the multi-agent assistant: ").strip()
    if not query:
        print("Please enter a question.")
        return
    result = workflow.invoke({"messages": [{"role": "user", "content": query}]})
    print(result["messages"][-1].content)


if __name__ == "__main__":
    main()
