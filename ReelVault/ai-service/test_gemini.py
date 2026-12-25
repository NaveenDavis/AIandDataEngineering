
import os
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI

# Load configuration from .env
load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env")

# Initialize Gemini through LangChain
llm = ChatGoogleGenerativeAI(
    model=model_name,
    api_key=api_key,
    temperature=0
)

# Send a test prompt
response = llm.invoke("Say hello to ReelVault in one sentence.")

print("Gemini response:")
print(response.content)
