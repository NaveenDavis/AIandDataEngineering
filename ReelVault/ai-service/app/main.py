from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.ai_service import (
    analyze_reel,
    generate_embedding,
    generate_expanded_search_embedding,
    answer_from_saved_reels,
)
from app.schemas import (
    ReelAnalysis,
    EmbeddingRequest,
    EmbeddingResponse,
    SearchExpansionRequest,
    SearchExpansionResponse,
    ReelChatRequest,
    ReelChatResponse,
)

app = FastAPI(
    title="ReelVault AI Service",
    description="AI-powered services for ReelVault",
    version="0.5.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ReelAnalysisRequest(BaseModel):
    caption: str = Field(
        min_length=1,
        max_length=10000,
        description="Instagram Reel caption"
    )


@app.get("/")
async def root():
    return {
        "message": "Welcome to ReelVault AI Service"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "reelvault-ai",
        "version": "0.5.0"
    }


@app.post("/api/v1/reels/analyze", response_model=ReelAnalysis)
async def analyze_reel_endpoint(request: ReelAnalysisRequest):
    try:
        result = await analyze_reel(request.caption)
        return result

    except Exception as error:
        print(f"AI analysis failed: {error}")

        raise HTTPException(
            status_code=502,
            detail="AI analysis failed. Please try again later."
        )


@app.post(
    "/api/v1/reels/embeddings",
    response_model=EmbeddingResponse
)
async def generate_embedding_endpoint(request: EmbeddingRequest):
    try:
        vector = await generate_embedding(request.text)

        return EmbeddingResponse(embedding=vector)

    except Exception as error:
        print(f"Embedding generation failed: {error}")

        raise HTTPException(
            status_code=502,
            detail="Embedding generation failed. Please try again later."
        )


@app.post(
    "/api/v1/search/embedding",
    response_model=SearchExpansionResponse
)
async def expanded_search_embedding_endpoint(
    request: SearchExpansionRequest
):
    try:
        embedding, expanded_queries = (
            await generate_expanded_search_embedding(request.query)
        )

        return SearchExpansionResponse(
            embedding=embedding,
            expanded_queries=expanded_queries
        )

    except Exception as error:
        print(f"Search query expansion failed: {error}")

        raise HTTPException(
            status_code=502,
            detail="Search query expansion failed. Please try again later."
        )



@app.post(
    "/api/v1/chat/ask",
    response_model=ReelChatResponse
)
async def ask_saved_reels_endpoint(request: ReelChatRequest):
    try:
        answer = await answer_from_saved_reels(
            request.question,
            request.reels
        )

        return ReelChatResponse(answer=answer)

    except Exception as error:
        print(f"Ask Your Reels failed: {error}")

        raise HTTPException(
            status_code=502,
            detail="Unable to answer from saved Reels. Please try again."
        )
