import { randomUUID } from "node:crypto";
import type { VectorStoreRepository } from "../repositories/vector-store.repository.js";
import type { EmbeddingService } from "../services/embedding.service.js";
import type { IngestionInput, IngestionResult } from "../services/ingestion.service.js";
import type { StoredChunk } from "../types/rag.types.js";
import type { Chunker } from "./chunker.js";

export class SQLiteIngestion {
  constructor(
    private readonly chunker: Chunker,
    private readonly embedding: EmbeddingService,
    private readonly repository: VectorStoreRepository,
  ) {}

  async ingest(input: IngestionInput): Promise<IngestionResult> {
    const documentId = randomUUID();
    const chunks = await this.buildChunks(documentId, input);
    this.repository.saveDocumentWithChunks(
      { id: documentId, filename: input.filename, createdAt: new Date().toISOString() },
      chunks,
    );
    return { documentId, chunkCount: chunks.length };
  }

  async update(documentId: string, input: IngestionInput): Promise<IngestionResult> {
    if (!documentId.trim()) throw new Error("Document ID cannot be empty");
    const document = this.repository.findDocumentById(documentId);
    if (!document) throw new Error(`Document not found: ${documentId}`);

    const chunks = await this.buildChunks(documentId, input);
    this.repository.replaceDocumentWithChunks({ ...document, filename: input.filename }, chunks);
    return { documentId, chunkCount: chunks.length };
  }

  private async buildChunks(documentId: string, input: IngestionInput): Promise<StoredChunk[]> {
    if (!input.filename.trim()) throw new Error("Filename cannot be empty");
    if (!input.content.trim()) throw new Error("Document content cannot be empty");

    const textChunks = this.chunker.split(input.content);
    const chunks: StoredChunk[] = [];
    for (const [chunkIndex, content] of textChunks.entries()) {
      chunks.push({
        id: `${documentId}-chunk-${chunkIndex}`,
        documentId,
        content,
        vector: await this.embedding.embed(content),
        metadata: { filename: input.filename, chunkIndex },
      });
    }
    return chunks;
  }
}
