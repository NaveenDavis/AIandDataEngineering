export interface ReelAnalysis {
  categories: string[];
  tags: string[];
  summary: string;
  confidence: number;
}

export interface EmbeddingResponse {
  embedding: number[];
}

export interface SearchEmbeddingResponse {
  embedding: number[];
  expanded_queries: string[];
}

const AI_API_URL = 'http://127.0.0.1:8000';

export async function analyzeReel(
  caption: string
): Promise<ReelAnalysis> {
  if (!caption.trim()) {
    throw new Error('Reel caption is empty');
  }

  const response = await fetch(
    `${AI_API_URL}/api/v1/reels/analyze`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ caption }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `AI analysis failed with status ${response.status}`
    );
  }

  return (await response.json()) as ReelAnalysis;
}

export async function generateEmbedding(
  text: string
): Promise<number[]> {
  if (!text.trim()) {
    throw new Error('Text for embedding cannot be empty');
  }

  const response = await fetch(
    `${AI_API_URL}/api/v1/reels/embeddings`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Embedding generation failed with status ${response.status}`
    );
  }

  const result =
    (await response.json()) as EmbeddingResponse;

  return result.embedding;
}

export async function expandSearchEmbedding(
  query: string
): Promise<{
  embedding: number[];
  expandedQueries: string[];
}> {
  if (!query.trim()) {
    throw new Error('Search query cannot be empty');
  }

  const response = await fetch(
    `${AI_API_URL}/api/v1/search/embedding`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `AI query expansion failed with status ${response.status}`
    );
  }

  const result =
    (await response.json()) as SearchEmbeddingResponse;

  return {
    embedding: result.embedding,
    expandedQueries: result.expanded_queries,
  };
}


export interface ReelChatContext {
  url: string;
  caption: string;
  summary: string;
  categories: string[];
  tags: string[];
}

export interface ReelChatResponse {
  answer: string;
}

export async function askYourReels(
  question: string,
  reels: ReelChatContext[]
): Promise<ReelChatResponse> {
  const response = await fetch(
    `${AI_API_URL}/api/v1/chat/ask`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ question, reels }),
    }
  );

  if (!response.ok) {
    throw new Error(`Ask Your Reels failed with status ${response.status}`);
  }

  return (await response.json()) as ReelChatResponse;
}
