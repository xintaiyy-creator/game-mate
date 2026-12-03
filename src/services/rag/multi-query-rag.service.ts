import type { MultiQueryRAGService } from "../../interfaces/multi-query-rag.interface.js";
import type { QueryDecompositionService } from "../../interfaces/query-decomposition.interface.js";
import type { RetrievalService } from "../../interfaces/retrieval.interface.js";
import type { EvidenceMatchingService } from "../../interfaces/evidence-matching.interface.js";
import type { RerankService } from "../../interfaces/rerank.interface.js";
import type { GeneratedAnswer } from "../../types/rag.types.js";
import type { EvidenceAggregationService } from "../../interfaces/evidence-aggregation.interface.js";
import type { AnswerGenerationService } from "../../interfaces/answer-generation.interface.js";

export class MultiQueryRAGServiceImpl implements MultiQueryRAGService {
  constructor(
    private decomposer: QueryDecompositionService,
    private retrieval: RetrievalService,
    private rerank: RerankService,
    private evidenceMatching: EvidenceMatchingService,
    private evidenceAggregation: EvidenceAggregationService,
    private answerGeneration: AnswerGenerationService,
  ) {}

  async answer(query: string): Promise<GeneratedAnswer> {
    if (!query.trim()) {
      throw new Error("Query cannot be empty");
    }

    // 1. 拆解原始问题
    const questions = await this.decomposer.decompose(query);

    if (questions.length === 0) {
      throw new Error("Query decomposition returned no questions");
    }

    console.log("\n[MultiQuery] 子问题数量：", questions.length);

    // 2. 每个子问题独立执行检索和证据匹配
    const results = await Promise.all(
      questions.map(async (question, index) => {
        console.log(`\n[MultiQuery] 处理问题 ${index + 1}: ${question}`);

        // 2.1 独立检索
        const candidates = await this.retrieval.search({
          query: question,
          topK: 10,
        });

        console.log(`[MultiQuery] 召回数量：${candidates.length}`);

        // 2.2 重排序
        const reranked = await this.rerank.rerank({
          query: question,
          candidates,
          topN: 5,
        });

        console.log(`[MultiQuery] Rerank 数量：${reranked.length}`);

        // 2.3 证据匹配
        const evidence = await this.evidenceMatching.match({
          question,
          candidates: reranked,
        });

        console.log(`[MultiQuery] 有效证据：${evidence.evidence.length}`);

        return evidence;
      }),
    );

    const aggregatedEvidence = this.evidenceAggregation.aggregate({
      originalQuestion: query,
      results,
    });

    return this.answerGeneration.generate(aggregatedEvidence);
  }
}
