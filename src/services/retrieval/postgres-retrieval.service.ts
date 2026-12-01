import type { PostgresRepository } from "../../repositories/postgres.repository.js";

import type { SimilarChunkRecord } from "../../types/postgres.types.js";

import type { VectorRetrievalService } from "../../interfaces/vector-retrieval.interface.js";

export class PostgresRetrievalService implements VectorRetrievalService {
  constructor(private readonly repository: PostgresRepository) {}

  async search({
    queryVector,
    topK,
    documentId,
  }: Parameters<VectorRetrievalService["search"]>[0]): Promise<
    SimilarChunkRecord[]
  > {
    const chunks = await this.repository.searchSimilarChunks({
      queryVector,
      topK,
      ...(documentId ? { documentId } : {}),
    });

    return chunks;
  }
}
