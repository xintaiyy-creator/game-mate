import type {
  QuestionEvidence,
  AggregatedEvidence,
} from "../types/rag.types.js";

export interface EvidenceAggregationService {
  aggregate(params: {
    originalQuestion: string;
    results: QuestionEvidence[];
  }): AggregatedEvidence;
}
