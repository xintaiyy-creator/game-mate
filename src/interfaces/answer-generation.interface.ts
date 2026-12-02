import type {
  AggregatedEvidence,
  GeneratedAnswer,
} from "../types/rag.types.js";

export interface AnswerGenerationService {
  generate(evidence: AggregatedEvidence): Promise<GeneratedAnswer>;
}
