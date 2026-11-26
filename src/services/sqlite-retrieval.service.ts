import type { RetrievalResult } from "../types/rag.types.js";
import type { RetrievalService } from "./retrieval.service.js";
import { VectorStoreRepository } from "../repositories/vector-store.repository.js";

export class SQLiteRetrievalService implements RetrievalService {
  constructor(
    private readonly repository: VectorStoreRepository,
  ) {}

  // 计算余弦相似度
  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Vector dimensions do not match");
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      const valueA = a[i];
      const valueB = b[i];

      if (valueA === undefined || valueB === undefined) {
        throw new Error("Invalid vector value");
      }

      dot += valueA * valueB;
      normA += valueA ** 2;
      normB += valueB ** 2;
    }

    if (normA === 0 || normB === 0) {
      throw new Error("Cannot calculate similarity for zero vector");
    }

    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async search(params: {
    query: string;
    queryVector: number[];
    topK: number;
  }): Promise<RetrievalResult[]> {
    if (!Number.isInteger(params.topK) || params.topK <= 0) {
      throw new Error("topK must be a positive integer");
    }

    if (params.queryVector.length === 0) {
      throw new Error("Query vector cannot be empty");
    }

    // 1. 从 SQLite 读取已持久化的 Chunk
    const chunks = this.repository.findAll();

    if (chunks.length === 0) {
      throw new Error("Knowledge base is empty");
    }

    // 2. 计算查询向量与每个文档向量的相似度
    const results: RetrievalResult[] = chunks.map(chunk => ({
      id: chunk.id,
      content: chunk.content,
      score: this.cosineSimilarity(
        params.queryVector,
        chunk.vector,
      ),
      ...(chunk.metadata ? { metadata: chunk.metadata } : {}),
    }));

    // 3. 排序并返回 TopK
    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, params.topK);
  }
}