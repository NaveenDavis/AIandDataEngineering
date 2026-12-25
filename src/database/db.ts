
import Dexie, { type Table } from 'dexie';

export interface Reel {
  url: string;
  caption: string;
  thumbnail?: string;
  savedAt: Date;
  source: string;
  isFavorite?: boolean;

  // AI-generated information
  aiCategories?: string[];
  aiTags?: string[];
  aiSummary?: string;
  aiConfidence?: number;
  aiAnalyzedAt?: Date;
  aiStatus?: 'pending' | 'completed' | 'failed';

  // Semantic search embedding
  embedding?: number[];
}

class ReelVaultDatabase extends Dexie {
  reels!: Table<Reel, string>;

  constructor() {
    super('ReelVaultDB');

    this.version(1).stores({
      reels: 'url, savedAt',
    });

    this.version(2).stores({
      reels: 'url, savedAt, isFavorite',
    });

    this.version(3).stores({
      reels: 'url, savedAt, isFavorite, aiStatus',
    });
  }
}

export const db = new ReelVaultDatabase();
