import type { EvidenceAggregationService } from "../../interfaces/evidence-aggregation.interface.js";

import type {
  QuestionEvidence,
  AggregatedEvidence,
  HybridRetrievalResult,
} from "../../types/rag.types.js";

export class EvidenceAggregationServiceImpl implements EvidenceAggregationService {
  aggregate(params: {
    originalQuestion: string;
    results: QuestionEvidence[];
  }): AggregatedEvidence {
    const { originalQuestion, results } = params;

    if (!originalQuestion.trim()) {
      throw new Error("Original question cannot be empty");
    }

    if (results.length === 0) {
      throw new Error("Question evidence results cannot be empty");
    }

    // 1. 判断每个子问题是否真正有有效证据
    const validResults = results.map((result) => {
      const hasValidEvidence =
        result.hasEvidence &&
        result.coverage !== "none" &&
        result.evidence.length > 0;

      return {
        ...result,
        hasEvidence: hasValidEvidence,
        coverage: hasValidEvidence ? result.coverage : ("none" as const),
        evidence: hasValidEvidence ? result.evidence : [],
      };
    });

    // 2. 计算整体 Coverage
    const coverage: AggregatedEvidence["coverage"] = validResults.every(
      (item) => item.coverage === "complete",
    )
      ? "complete"
      : validResults.every((item) => item.coverage === "none")
        ? "none"
        : "partial";

    // 3. 收集没有答案的子问题
    const unansweredQuestions = validResults
      .filter((item) => item.coverage === "none")
      .map((item) => item.question);

    // 4. 按 Chunk ID 合并证据
    const evidenceMap = new Map<
      string,
      {
        chunk: HybridRetrievalResult;
        supportedQuestions: string[];
      }
    >();

    for (const result of validResults) {
      for (const chunk of result.evidence) {
        const existing = evidenceMap.get(chunk.id);

        if (existing) {
          if (!existing.supportedQuestions.includes(result.question)) {
            existing.supportedQuestions.push(result.question);
          }
        } else {
          evidenceMap.set(chunk.id, {
            chunk,
            supportedQuestions: [result.question],
          });
        }
      }
    }

    // 5. 转换为最终结果
    const evidence = Array.from(evidenceMap.values());

    return {
      originalQuestion,
      coverage,
      questions: validResults,
      evidence,
      unansweredQuestions,
    };
  }
}
