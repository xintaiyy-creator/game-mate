import type { AggregatedEvidence } from "../types/rag.types.js";

export interface AnswerGenerationService {
  generate(evidence: AggregatedEvidence): Promise<string>;
}
