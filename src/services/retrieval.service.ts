import type { HybridRetrievalResult } from "../types/rag.types.ts";

export interface RetrievalService {
  search(params: {
    query: string;
    topK: number;
  }): Promise<HybridRetrievalResult[]>;
}
