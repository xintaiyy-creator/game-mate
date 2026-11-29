import type { PostgresRepository } from "../repositories/postgres.repository.js";
import type { RetrievalResult } from "../types/rag.types.js";
import type { RetrievalService } from "./retrieval.service.js";

export class PostgresRetrievalService implements RetrievalService {
  constructor(private readonly repository: PostgresRepository) {}

  async search(
    { queryVector, topK }: Parameters<RetrievalService["search"]>[0],
  ): Promise<RetrievalResult[]> {
    const chunks = await this.repository.searchSimilarChunks({ queryVector, topK });

    return chunks.map(({ id, documentId, content, metadata, distance }) => ({
      id,
      content,
      score: 1 - distance,
      metadata: { ...metadata, documentId },
    }));
  }
}
