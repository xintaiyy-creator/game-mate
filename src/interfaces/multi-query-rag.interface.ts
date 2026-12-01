import type { QuestionEvidence } from "../types/rag.types.js";

export interface MultiQueryRAGService {
  answer(query: string): Promise<QuestionEvidence[]>;
}
