interface BM25Document {
  content: string;
  tokens: string[];
  termFrequency: Map<string, number>;
  length: number;
}

interface BM25Index {
  documents: BM25Document[];
  documentFrequency: Map<string, number>;
  idf: Map<string, number>;
  averageDocumentLength: number;
}

interface BM25SearchResult {
  content: string;
  score: number;
  index: number;
}

export class BM25RetrievalService {
  private readonly k1 = 1.5;
  private readonly b = 0.75;
  private index: BM25Index | null = null;

  build(contents: string[]): void {
    this.index = this.buildIndex(contents);
  }

  private getIndex(): BM25Index {
    if (!this.index) {
      throw new Error("BM25 index has not been built");
    }

    return this.index;
  }

  search(params: { query: string; topK: number }): BM25SearchResult[] {
    const { query, topK } = params;

    if (!query.trim()) {
      throw new Error("Query cannot be empty");
    }

    if (!Number.isInteger(topK) || topK <= 0) {
      throw new Error("topK must be a positive integer");
    }

    // 1. 查询知识库索引

    const index = this.getIndex();

    // 2. 查询分词
    const queryTokens = [...new Set(this.tokenize(query))];

    // 3. 计算每个 Chunk 的 BM25 得分
    const results = index.documents.map((document, i) => ({
      content: document.content,
      index: i,
      score: this.calculateBM25(queryTokens, document, index),
    }));

    // 4. 按得分降序排序
    // 5. 返回 TopK
    return results
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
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

  private buildIndex(contents: string[]): BM25Index {
    if (contents.length === 0) {
      throw new Error("BM25 documents cannot be empty");
    }
    // 1. 遍历所有 Chunk
    const chunks: BM25Document[] = [];
    contents.forEach((content) => {
      // 2. tokenize
      const tokens = this.tokenize(content);
      // 3. 计算每个 Chunk 的 TF
      const tfMap = this.calculateTermFrequency(tokens);
      chunks.push({
        content,
        tokens,
        termFrequency: tfMap,
        length: tokens.length,
      });
    });
    // 4. 计算整个知识库的 DF
    const dfMap = this.calculateDocumentFrequency(
      chunks.map((doc) => doc.tokens),
    );
    // 5. 计算 IDF
    const idf = this.calculateIDF(chunks.length, dfMap);
    // 6. 计算平均文档长度
    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const avgdl = totalLength / chunks.length;
    // 7. 返回 BM25Index
    return {
      documents: chunks,
      documentFrequency: dfMap,
      idf,
      averageDocumentLength: avgdl,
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
}
