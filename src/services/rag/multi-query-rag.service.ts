import type { MultiQueryRAGService } from "../../interfaces/multi-query-rag.interface.js";
import type { QueryDecompositionService } from "../../interfaces/query-decomposition.interface.js";
import type { RetrievalService } from "../../interfaces/retrieval.interface.js";
import type { EvidenceMatchingService } from "../../interfaces/evidence-matching.interface.js";
import type { QuestionEvidence } from "../../types/rag.types.js";
import type { RerankService } from "../../interfaces/rerank.interface.js";

export class MultiQueryRAGServiceImpl implements MultiQueryRAGService {
  constructor(
    private decomposer: QueryDecompositionService,
    private retrieval: RetrievalService,
    private rerank: RerankService,
    private evidenceMatching: EvidenceMatchingService,
  ) {}

  async answer(query: string): Promise<QuestionEvidence[]> {
    // 1. 拆解原始问题
    const questions = await this.decomposer.decompose(query);

    // 2. 每个子问题独立执行检索和证据匹配
    const results = await Promise.all(
      questions.map(async (question) => {
        // 独立检索
        const candidates = await this.retrieval.search({
          query: question,
          topK: 10,
        });

        // 重排序
        const reranked = await this.rerank.rerank({
          query: question,
          candidates,
          topN: 5,
        });

        // 证据匹配
        return this.evidenceMatching.match({
          question,
          candidates: reranked,
        });
      }),
    );

    return results;
  }
}
