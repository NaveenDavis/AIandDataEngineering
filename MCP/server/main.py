"""A small MCP server exposing safe, local learning tools."""
from __future__ import annotations

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("Naveen Learning Tools")

NOTES = {
    "mcp": "MCP standardizes how applications provide context and tools to AI clients.",
    "rag": "RAG retrieves relevant external information and supplies it to an LLM as context.",
    "spring boot": "Spring Boot simplifies Spring application setup using auto-configuration and starters.",
    "context engineering": "Context engineering selects and structures information supplied to an LLM.",
}


@mcp.tool()
def calculate(expression: str) -> str:
    """Evaluate a basic arithmetic expression (+, -, *, / and parentheses)."""
    import ast
    import operator

    operations = {
        ast.Add: operator.add,
        ast.Sub: operator.sub,
        ast.Mult: operator.mul,
        ast.Div: operator.truediv,
        ast.Pow: operator.pow,
        ast.USub: operator.neg,
        ast.UAdd: operator.pos,
    }

    def evaluate(node):
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in operations:
            left, right = evaluate(node.left), evaluate(node.right)
            if isinstance(node.op, ast.Pow) and abs(right) > 8:
                raise ValueError("Exponent is too large.")
            return operations[type(node.op)](left, right)
        if isinstance(node, ast.UnaryOp) and type(node.op) in operations:
            return operations[type(node.op)](evaluate(node.operand))
        raise ValueError("Only basic arithmetic is allowed.")

    if len(expression) > 100:
        return "Expression is too long."
    try:
        return str(evaluate(ast.parse(expression, mode="eval").body))
    except (SyntaxError, ValueError, ZeroDivisionError, OverflowError) as exc:
        return f"Could not calculate expression: {exc}"


@mcp.tool()
def search_notes(topic: str) -> str:
    """Search a small set of Java and AI learning notes by topic."""
    query = topic.strip().lower()
    if not query:
        return "Please provide a topic."
    matches = [f"{key}: {value}" for key, value in NOTES.items() if query in key or key in query]
    return "\n".join(matches) if matches else f"No learning note found for '{topic}'."


@mcp.tool()
def get_profile() -> dict:
    """Return a short professional profile for the demo user."""
    return {
        "role": "Java Backend Developer",
        "experience": "5 years",
        "primary_skills": ["Java", "Spring Boot", "REST APIs", "Microservices", "PostgreSQL"],
        "learning": ["MCP", "RAG", "LLM APIs", "AI agents", "Docker", "Kafka"],
    }


if __name__ == "__main__":
    mcp.run(transport="stdio")
