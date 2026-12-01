import type { HybridRetrievalResult } from "../types/rag.types.js";

export interface RetrievalService {
  search(params: {
    query: string;
    topK: number;
  }): Promise<HybridRetrievalResult[]>;
}
