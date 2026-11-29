import type { MarkdownParser } from "./parsers/markdown-parser.js";
import type { SemanticChunker } from "./semantic-chunker.service.js";
import type { EmbeddingService } from "./embedding.service.js";
import type {
  DocumentRecord,
  CreateChunkRecord,
} from "../types/postgres.types.js";
import { PostgresRepository } from "../repositories/postgres.repository.js";
import { Pool } from "pg";

export interface IngestionInput {
  filename: string;
  content: string;
}

export interface IngestionResult {
  documentId: string;
  chunkCount: number;
}

export class IngestionService {
  constructor(
    private readonly parser: MarkdownParser,
    private readonly chunker: SemanticChunker,
    private readonly embedding: EmbeddingService,
    private readonly repository: PostgresRepository,
    private readonly pool: Pool,
  ) {}

  async ingestDocument({
    name,
    content,
  }: {
    name: string;
    content: string;
  }): Promise<DocumentRecord> {
    // 1. Markdown 解析
    const blocks = this.parser.parse(content);

    // 2. 语义分块
    const chunks = this.chunker.split(blocks);

    if (chunks.length === 0) {
      throw new Error("文档不可以为空");
    }

    // 3. embedding 化
    const embeddings = await Promise.all(
      chunks.map((chunk) => this.embedding.embed(chunk.content)),
    );

    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");

      // 创建 Document
      const document = await this.repository.createDocument(name, client);
      // 创建 Chunks
      const chunkRecords = chunks.map((chunk, index) => ({
        documentId: document.id,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        embedding: embeddings[index]!,
        metadata: {
          headingPath: chunk.headingPath,
        },
      }));

      await this.repository.createChunks(chunkRecords, client);

      await client.query("COMMIT");
      return document;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async updateDocument({
    documentId,
    name,
    content,
  }: {
    documentId: string;
    name: string;
    content: string;
  }): Promise<DocumentRecord | null> {
    // 1. 检查参数
    if (!documentId.trim()) {
      throw new Error("没有documentId");
    }
    if (!name) {
      throw new Error("没有name");
    }
    if (!content.trim()) {
      throw new Error("没有content");
    }
    // 2. 检查 Document 是否存在
    // 3. Markdown 解析
    const blocks = this.parser.parse(content);

    // 4. SemanticChunker 分块
    const chunks = this.chunker.split(blocks);

    if (chunks.length === 0) {
      throw new Error("文档不可以为空");
    }

    // 5. 生成 Embedding
    const embeddings = await Promise.all(
      chunks.map((chunk) => this.embedding.embed(chunk.content)),
    );

    // 6. 获取 PoolClient
    const client = await this.pool.connect();

    // 7. BEGIN
    try {
      await client.query("BEGIN");
      // 8. SELECT FOR UPDATE
      const document = await this.repository.findDocumentByIdForUpdate(
        documentId,
        client,
      );
      if (!document) {
        throw new Error(`Document 没找着：${documentId}`);
      }
      // 9. 删除旧 Chunk
      await this.repository.deleteChunksByDocumentId(documentId, client);
      // 10. 更新 Document
      const updatedDocument = await this.repository.updateDocument(
        documentId,
        name,
        client,
      );
      // 11. 创建新 Chunk
      // 创建 Chunks
      const chunkRecords = chunks.map((chunk, index) => ({
        documentId: documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        embedding: embeddings[index]!,
        metadata: {
          headingPath: chunk.headingPath,
        },
      }));

      await this.repository.createChunks(chunkRecords, client);

      // 12. COMMIT
      await client.query("COMMIT");

      return updatedDocument;
    } catch (err) {
      // 13. ROLLBACK / RELEASE
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteDocument(documentId: string): Promise<void> {
    if (!documentId.trim()) {
      throw new Error("Document ID cannot be empty");
    }

    const client = await this.pool.connect();

    try {
      // 1. BEGIN
      await client.query("BEGIN");
      // 2. 调用 repository.deleteDocumentById()
      await this.repository.deleteDocumentById(documentId, client);
      // 3. COMMIT
      await client.query("COMMIT");
    } catch (error) {
      // 4. ROLLBACK
      await client.query("ROLLBACK");
      throw error;
    } finally {
      // 5. RELEASE
      client.release();
    }
  }
}
