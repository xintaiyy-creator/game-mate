import type {
  HybridRetrievalResult,
  RerankedRetrievalResult,
} from "../types/rag.types.js";

export interface RerankService {
  rerank(params: {
    query: string;
    candidates: HybridRetrievalResult[];
    topN: number;
  }): Promise<RerankedRetrievalResult[]>;
}
