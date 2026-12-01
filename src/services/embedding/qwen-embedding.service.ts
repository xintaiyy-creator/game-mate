import OpenAI from "openai";
import type { EmbeddingService } from "../../interfaces/embedding.interface.js";

export class QwenEmbeddingService implements EmbeddingService {
  private client: OpenAI;

  constructor(apiKey: string, baseURL: string) {
    this.client = new OpenAI({
      apiKey,
      baseURL,
    });
  }

  async embed(text: string): Promise<number[]> {
    if (!text.trim()) {
      throw new Error("Embedding text cannot be empty");
    }

    const response = await this.client.embeddings.create({
      model: "text-embedding-v4",
      input: text,
      dimensions: 768,
    });

    const vector = response.data[0]?.embedding;

    if (!vector || vector.length !== 768) {
      throw new Error(`Invalid embedding dimensions: ${vector?.length ?? 0}`);
    }

    if (!vector.every(Number.isFinite)) {
      throw new Error("Embedding contains invalid numbers");
    }

    return vector;
  }
}
