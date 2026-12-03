import type { GeneratedAnswer } from "../types/rag.types.js";

export interface MultiQueryRAGService {
  answer(query: string): Promise<GeneratedAnswer>;
}
