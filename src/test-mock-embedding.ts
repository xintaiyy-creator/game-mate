import type { EmbeddingService } from "./services/embedding.service.js";

export class MockEmbeddingService implements EmbeddingService {
  private count = 0;

  async embed(text: string): Promise<number[]> {
    this.count++;

    console.log(`[MockEmbedding] 第 ${this.count} 次调用`);

    if (this.count === 3) {
      throw new Error("Simulated Embedding API failure");
    }

    return Array(768).fill(0.1);
  }
}

async function main() {
  const mockEmbedding = new MockEmbeddingService();

  for (var i = 0; i <= 3; i++) {
    try {
      const vector = await mockEmbedding.embed(`测试文本${i}`);
      console.log(`成功，向量维度：${vector.length}`);
    } catch (err) {
      console.log(`捕获到异常：${err}`);
    }
  }
}
main();
