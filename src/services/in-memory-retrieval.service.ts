
import type { EmbeddingService } from "./embedding.service.js";
import type { RetrievalService } from "./retrieval.service.js";
import type { RetrievalResult } from "../types/rag.types.js";

interface StoredChunk {
  id: string;
  content: string;
  vector: number[];
}

export class InMemoryRetrievalService implements RetrievalService {
  private chunks: StoredChunk[] = [];

  constructor(private embedding: EmbeddingService) {}

  // 初始化知识库：计算每个 Chunk 的向量
  async initialize(): Promise<void> {
    const documents = [
      {
        id: "chunk-001",
        content: "普通员工国内出差住宿标准为500元/晚。",
      },
      {
        id: "chunk-002",
        content: "部门负责人国内出差住宿标准为900元/晚。",
      },
      {
        id: "chunk-003",
        content: "普通员工住宿超标准时，必须提前向直属领导提交书面申请并获得批准。",
      },
    ];

    this.chunks = await Promise.all(
      documents.map(async (doc) => ({
        ...doc,
        vector: await this.embedding.embed(
          doc.content,
          "RETRIEVAL_DOCUMENT"
        ),
      }))
    );

    console.log(`知识库初始化完成，共 ${this.chunks.length} 个 Chunk`);
  }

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

  // 根据问题向量检索最相关的 Chunk
  async search(params: {
    query: string;
    queryVector: number[];
    topK: number;
  }): Promise<RetrievalResult[]> {
    if (this.chunks.length === 0) {
      throw new Error("Knowledge base is not initialized");
    }

    const results = this.chunks.map((chunk) => ({
      id: chunk.id,
      content: chunk.content,
      score: this.cosineSimilarity(
        params.queryVector,
        chunk.vector
      ),
    }));

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, params.topK);
  }
}
