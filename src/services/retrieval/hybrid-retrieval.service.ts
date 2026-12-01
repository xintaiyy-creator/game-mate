import type { EmbeddingService } from "../../interfaces/embedding.interface.js";
import type { RetrievalService } from "../../interfaces/retrieval.interface.js";
import type { BM25RetrievalService } from "./bm25-retrieval.service.js";
import type { PostgresRepository } from "../../repositories/postgres.repository.js";
import type { HybridRetrievalResult } from "../../types/rag.types.js";

export class HybridRetrievalService implements RetrievalService {
  private readonly rrfK = 60;

  constructor(
    private readonly embedding: EmbeddingService,
    private readonly bm25: BM25RetrievalService,
    private readonly repository: PostgresRepository,
  ) {}

  async search(params: {
    query: string;
    topK: number;
    documentId?: string;
  }): Promise<HybridRetrievalResult[]> {
    const { query, topK, documentId } = params;

    if (!query.trim()) {
      throw new Error("Query cannot be empty");
    }

    if (!Number.isInteger(topK) || topK <= 0) {
      throw new Error("topK must be a positive integer");
    }

    // 1. 确定两路检索的候选数量
    const candidateTopK = Math.max(topK * 2, 10);

    // 2. Query Embedding
    const queryVector = await this.embedding.embed(query);

    // 3. 并行执行向量检索和 BM25 检索
    const [vectorResults, keywordResults] = await Promise.all([
      this.repository.searchSimilarChunks({
        queryVector,
        topK: candidateTopK,
        ...(documentId !== undefined ? { documentId } : {}),
      }),

      Promise.resolve(
        this.bm25.search({
          query,
          topK: candidateTopK,
          ...(documentId !== undefined ? { documentId } : {}),
        }),
      ),
    ]);

    // 4. RRF 融合
    const resultMap = new Map<string, HybridRetrievalResult>();

    // 5. 处理向量检索结果
    vectorResults.forEach((item, index) => {
      const rank = index + 1;

      resultMap.set(item.id, {
        id: item.id,
        documentId: item.documentId,
        chunkIndex: item.chunkIndex,
        content: item.content,
        metadata: item.metadata,
        vectorRank: rank,
        vectorDistance: Number(item.distance),
        rrfScore: 1 / (this.rrfK + rank),
      });
    });

    // 6. 处理 BM25 检索结果
    keywordResults.forEach((item, index) => {
      const rank = index + 1;
      const existing = resultMap.get(item.id);

      if (existing) {
        existing.keywordRank = rank;
        existing.keywordScore = item.score;
        existing.rrfScore += 1 / (this.rrfK + rank);
      } else {
        resultMap.set(item.id, {
          id: item.id,
          documentId: item.documentId,
          chunkIndex: item.chunkIndex,
          content: item.content,
          metadata: item.metadata,
          keywordRank: rank,
          keywordScore: item.score,
          rrfScore: 1 / (this.rrfK + rank),
        });
      }
    });

    // 7. 排序并返回 TopK
    return [...resultMap.values()]
      .sort((a, b) => b.rrfScore - a.rrfScore || a.chunkIndex - b.chunkIndex)
      .slice(0, topK);
  }
}
