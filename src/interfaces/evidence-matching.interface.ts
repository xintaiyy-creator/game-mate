import type { QuestionEvidence } from "../types/rag.types.js";
import type { HybridRetrievalResult } from "../types/rag.types.js";

export interface EvidenceMatchingService {
  match(params: {
    question: string;
    candidates: HybridRetrievalResult[];
  }): Promise<QuestionEvidence>;
}
