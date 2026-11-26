
import type { RetrievalResult } from "../types/rag.types.js";
import { VectorStoreRepository } from "../repositories/vector-store.repository.js";

export class KeywordRetrievalService {
  constructor(
    private readonly repository: VectorStoreRepository,
  ) {}

  // 将中文拆成相邻双字词组，同时保留英文单词和数字
  private tokenize(text: string): string[] {
    const normalized = text.toLowerCase();
    const terms: string[] = [];

    const segments = normalized.match(/[\u4e00-\u9fa5]+|[a-z0-9]+/g) ?? [];

    for (const segment of segments) {
      if (/^[a-z0-9]+$/.test(segment)) {
        terms.push(segment);
        continue;
      }

      for (let i = 0; i < segment.length - 1; i++) {
        terms.push(segment.slice(i, i + 2));
      }

      // 单个汉字也保留，避免单字查询完全无法匹配
      if (segment.length === 1) {
        terms.push(segment);
      }
    }

    return [...new Set(terms)];
  }

  async search(params: {
    query: string;
    topK: number;
  }): Promise<RetrievalResult[]> {
    if (!Number.isInteger(params.topK) || params.topK <= 0) {
      throw new Error("topK must be a positive integer");
    }

    const terms = this.tokenize(params.query);

    if (terms.length === 0) return [];

    // 从 SQLite 读取与向量检索相同的数据
    const documents = this.repository.findAll();

    const results = documents
      .map(doc => {
        const content = doc.content.toLowerCase();

        const score = terms.reduce(
          (total, term) =>
            total + (content.includes(term) ? 1 : 0),
          0,
        );

        return {
          id: doc.id,
          content: doc.content,
          score,
          ...(doc.metadata ? { metadata: doc.metadata } : {}),
        };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, params.topK);

    return results;
  }
}
