import type { ChunkRecord } from "../../types/postgres.types.js";
import type { HeadingPathItem } from "../../types/document.types.js";

interface BM25Document {
  id: string;
  documentId: string;
  chunkIndex: number;

  content: string;
  tokens: string[];
  termFrequency: Map<string, number>;
  length: number;

  headingPath: HeadingPathItem[];
  headingTokens: string[];
  headingTermFrequency: Map<string, number>;

  metadata: Record<string, unknown>;
}

export interface BM25Index {
  documents: BM25Document[];

  // 正文统计
  documentFrequency: Map<string, number>;
  idf: Map<string, number>;

  // 标题统计
  headingDocumentFrequency: Map<string, number>;
  headingIdf: Map<string, number>;

  averageDocumentLength: number;
}

interface BM25SearchResult {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  metadata: Record<string, unknown>;
  contentScore: number;
  headingScore: number;
  finalScore: number;
  score: number;
}

export class BM25RetrievalService {
  private readonly k1 = 1.5;
  private readonly b = 0.75;
  private index: BM25Index | null = null;

  build(chunks: ChunkRecord[]): void {
    this.index = this.buildIndex(chunks);
  }

  private getIndex(): BM25Index {
    if (!this.index) {
      throw new Error("BM25 index has not been built");
    }

    return this.index;
  }

  search(params: {
    query: string;
    topK: number;
    documentId?: string;
  }): BM25SearchResult[] {
    const { query, topK, documentId } = params;

    if (!query.trim()) {
      throw new Error("Query cannot be empty");
    }

    if (!Number.isInteger(topK) || topK <= 0) {
      throw new Error("topK must be a positive integer");
    }

    const index = this.getIndex();

    const queryTokens = [...new Set(this.tokenize(query))];

    if (queryTokens.length === 0) {
      return [];
    }

    const documents =
      documentId !== undefined
        ? index.documents.filter((doc) => doc.documentId === documentId)
        : index.documents;

    const headingWeight = 2;

    const results = documents.map((document) => {
      const contentScore = this.calculateBM25(queryTokens, document, index);

      const headingScore = this.calculateHeadingScore(
        queryTokens,
        document,
        index,
      );

      const finalScore = contentScore + headingWeight * headingScore;

      return {
        id: document.id,
        documentId: document.documentId,
        chunkIndex: document.chunkIndex,
        content: document.content,
        metadata: document.metadata,
        contentScore,
        headingScore,
        finalScore,
        score: finalScore,
      };
    });

    return results
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.chunkIndex - b.chunkIndex)
      .slice(0, topK);
  }

  private tokenize(text: string): string[] {
    const segments = text.match(/[\p{Script=Han}]+|[a-zA-Z0-9]+/gu) ?? [];

    const tokens: string[] = [];

    for (const segment of segments) {
      // 英文和数字：完整保留
      if (/^[a-zA-Z0-9]+$/.test(segment)) {
        tokens.push(segment.toLowerCase());
        continue;
      }

      // 中文：转换为字符数组
      const chars = Array.from(segment);

      // 单个汉字兜底
      if (chars.length === 1) {
        tokens.push(chars[0]!);
        continue;
      }

      // 中文双字滑动窗口
      for (let i = 0; i < chars.length - 1; i++) {
        tokens.push(chars[i]! + chars[i + 1]!);
      }
    }

    return tokens;
  }

  private calculateTermFrequency(tokens: string[]): Map<string, number> {
    const tfMap = new Map<string, number>();

    for (const token of tokens) {
      const count = tfMap.get(token) ?? 0;
      tfMap.set(token, count + 1);
    }

    return tfMap;
  }

  private calculateDocumentFrequency(
    documents: string[][],
  ): Map<string, number> {
    const dfMap = new Map<string, number>();

    for (const tokens of documents) {
      // 每个 Chunk 内部去重
      const uniqueTokens = new Set(tokens);

      for (const token of uniqueTokens) {
        const count = dfMap.get(token) ?? 0;
        dfMap.set(token, count + 1);
      }
    }

    return dfMap;
  }

  private calculateIDF(
    totalDocuments: number,
    documentFrequency: Map<string, number>,
  ): Map<string, number> {
    const idfMap = new Map<string, number>();

    for (const [token, df] of documentFrequency) {
      const idf = Math.log(1 + (totalDocuments - df + 0.5) / (df + 0.5));

      idfMap.set(token, idf);
    }

    return idfMap;
  }

  private buildIndex(chunks: ChunkRecord[]): BM25Index {
    if (chunks.length === 0) {
      throw new Error("BM25 documents cannot be empty");
    }
    // 1. 遍历所有 Chunk
    const documents: BM25Document[] = chunks.map((chunk) => {
      // 2. tokenize
      const tokens = this.tokenize(chunk.content);

      const headingPath = chunk.metadata.headingPath;

      const headingText = Array.isArray(headingPath)
        ? headingPath
            .filter((item) => item.level > 1)
            .map((item) => {
              if (
                typeof item === "object" &&
                item !== null &&
                "content" in item &&
                typeof item.content === "string"
              ) {
                return item.content;
              }

              return "";
            })
            .map((text) => text.replace(/^\s*\d+(?:\.\d+)*[.、．]?\s*/, ""))
            .filter(Boolean)
            .join(" ")
        : "";

      const headingTokens = [...new Set(this.tokenize(headingText))];
      const headingTermFrequency = this.calculateTermFrequency(headingTokens);

      return {
        id: chunk.id,
        documentId: chunk.documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        tokens,
        termFrequency: this.calculateTermFrequency(tokens),
        length: tokens.length,
        headingPath: headingPath as HeadingPathItem[],
        headingTokens,
        headingTermFrequency,
        metadata: chunk.metadata ?? {},
      };
    });

    // 4. 计算整个知识库的 DF
    const dfMap = this.calculateDocumentFrequency(
      documents.map((doc) => doc.tokens),
    );
    // 5. 计算 IDF
    const idf = this.calculateIDF(documents.length, dfMap);

    const headingDfMap = this.calculateDocumentFrequency(
      documents.map((doc) => doc.headingTokens),
    );

    const headingIdf = this.calculateIDF(documents.length, headingDfMap);

    // 6. 计算平均文档长度
    const totalLength = documents.reduce((sum, doc) => sum + doc.length, 0);
    const averageDocumentLength = totalLength / documents.length;
    // 7. 返回 BM25Index
    return {
      documents,
      documentFrequency: dfMap,
      idf,
      headingDocumentFrequency: headingDfMap,
      headingIdf,
      averageDocumentLength,
    };
  }

  private calculateBM25(
    queryTokens: string[],
    document: BM25Document,
    index: BM25Index,
  ): number {
    let score = 0;

    // 遍历查询词
    for (const token of queryTokens) {
      // 1. 获取 IDF
      const idf = index.idf.get(token);

      if (idf === undefined) {
        continue;
      }

      // 2. 获取当前 Chunk 中的词频
      const tf = document.termFrequency.get(token) ?? 0;

      if (tf === 0) {
        continue;
      }

      // 3. 计算文档长度归一化
      const lengthNorm =
        1 - this.b + this.b * (document.length / index.averageDocumentLength);

      // 4. 计算 TF 饱和部分
      const tfScore = (tf * (this.k1 + 1)) / (tf + this.k1 * lengthNorm);

      // 5. 累加最终得分
      score += idf * tfScore;
    }

    return score;
  }

  private calculateHeadingScore(
    queryTokens: string[],
    document: BM25Document,
    index: BM25Index,
  ): number {
    let score = 0;

    for (const token of queryTokens) {
      const tf = document.headingTermFrequency.get(token) ?? 0;

      const idf = index.headingIdf.get(token) ?? 0;

      if (tf > 0) {
        score += idf;
      }
    }

    return score;
  }
}
