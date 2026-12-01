import type { SimilarChunkRecord } from "../types/postgres.types.js";

export interface VectorRetrievalService {
  search(params: {
    queryVector: number[];
    topK: number;
    documentId?: string;
  }): Promise<SimilarChunkRecord[]>;
}
