import type { RetrievalResult } from "../types/rag.types.ts";

export interface RerankService {
  rerank(params: {
    query: string;
    candidates: RetrievalResult[];
    topN: number;
  }): Promise<RetrievalResult[]>;
}
