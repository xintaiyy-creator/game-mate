import type { MarkdownParser } from "./parsers/markdown-parser.js";
import type { SemanticChunker } from "./semantic-chunker.service.js";
import type { EmbeddingService } from "./embedding.service.js";
import type { DocumentRecord } from "../types/postgres.types.js";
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
    if (content.length === 0) {
      throw new Error("文档不可以为空");
    }
    // 1. Markdown 解析
    const blocks = this.parser.parse(content);

    // 2. 语义分块
    const chunks = this.chunker.split(blocks);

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
      const chunks = contents.map((content, index) => ({
        documentId: document.id,
        chunkIndex: index,
        content,
        embedding: embeddings[index]!,
      }));

      await this.repository.createChunks(chunks, client);

      await client.query("COMMIT");
      return document;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
}
