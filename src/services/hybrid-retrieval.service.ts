
import type { RetrievalResult } from "../types/rag.types.js";
import type { RetrievalService } from "./retrieval.service.js";
import { KeywordRetrievalService } from "./keyword-retrieval.service.js";

export class HybridRetrievalService implements RetrievalService {
  constructor(
    private vectorRetrieval: RetrievalService,
    private keywordRetrieval: KeywordRetrievalService,
    private rrfK = 60
  ) {}

  async search(params: {
    query: string;
    queryVector: number[];
    topK: number;
  }): Promise<RetrievalResult[]> {
    // 1. 并行执行两路检索
    const [vectorResults, keywordResults] = await Promise.all([
      this.vectorRetrieval.search({
        query: params.query,
        queryVector: params.queryVector,
        topK: 5,
      }),
      this.keywordRetrieval.search({
        query: params.query,
        topK: 5,
      }),
    ]);

    // 2. 保存每个 Chunk 的融合信息
    const resultMap = new Map<
      string,
      {
        result: RetrievalResult;
        vectorRank?: number;
        keywordRank?: number;
        rrfScore: number;
      }
    >();

    // 3. 记录 Vector Search 排名
    vectorResults.forEach((item, index) => {
      resultMap.set(item.id, {
        result: item,
        vectorRank: index + 1,
        rrfScore: 1 / (this.rrfK + index + 1),
      });
    });

    // 4. 记录 Keyword Search 排名
    keywordResults.forEach((item, index) => {
      const existing = resultMap.get(item.id);
      const rank = index + 1;
      const keywordScore = 1 / (this.rrfK + rank);

      if (existing) {
        existing.keywordRank = rank;
        existing.rrfScore += keywordScore;
      } else {
        resultMap.set(item.id, {
          result: item,
          keywordRank: rank,
          rrfScore: keywordScore,
        });
      }
    });

    // 5. 按 RRF 分数从高到低排序
    return Array.from(resultMap.values())
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, params.topK)
      .map(item => ({
        ...item.result,
        score: item.rrfScore,
        metadata: {
          ...item.result.metadata,
          vectorRank: item.vectorRank,
          keywordRank: item.keywordRank,
          rrfScore: item.rrfScore,
        },
      }));
  }
}
