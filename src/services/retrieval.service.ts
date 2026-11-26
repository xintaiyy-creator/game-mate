import type { RetrievalResult } from "../types/rag.types.ts";

export interface RetrievalService {
  search(params: {
    query: string;
    queryVector: number[];
    topK: number;
  }): Promise<RetrievalResult[]>;
}
