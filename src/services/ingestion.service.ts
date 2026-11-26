import { Chunker } from "./chunker.service.js";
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
    private readonly chunker: Chunker,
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
    const contents = this.chunker.split(content);

    if (contents.length === 0) {
      throw new Error("文档不可以为空");
    }

    const embeddings = await Promise.all(
      contents.map((chunk) => this.embedding.embed(chunk)),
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

  // async ingest(input: IngestionInput): Promise<IngestionResult> {
  //   if (!input.filename.trim()) {
  //     throw new Error("Filename cannot be empty");
  //   }

  //   if (!input.content.trim()) {
  //     throw new Error("Document content cannot be empty");
  //   }

  //   // 1. 生成文档 ID
  //   const documentId = randomUUID();

  //   // 2. 文本切分
  //   const textChunks = this.chunker.split(input.content);

  //   if (textChunks.length === 0) {
  //     throw new Error("No chunks generated");
  //   }

  //   // 3. 计算每个 Chunk 的向量
  //   const storedChunks = [];

  //   for (let i = 0; i < textChunks.length; i++) {
  //     const content = textChunks[i]!;

  //     const vector = await this.embedding.embed(content, "RETRIEVAL_DOCUMENT");

  //     storedChunks.push({
  //       id: `${documentId}-chunk-${i}`,
  //       documentId,
  //       content,
  //       vector,
  //       metadata: {
  //         filename: input.filename,
  //         chunkIndex: i,
  //       },
  //     });
  //   }

  //   // 4. 组装文档记录
  //   const document = {
  //     id: documentId,
  //     filename: input.filename,
  //     createdAt: new Date().toISOString(),
  //   };

  //   // 5. 原子保存 Document 和所有 Chunk
  //   this.repository.createChunks(storedChunks);

  //   console.log(
  //     `[Ingestion] Document saved: ${input.filename}, chunks: ${storedChunks.length}`,
  //   );

  //   return {
  //     documentId,
  //     chunkCount: storedChunks.length,
  //   };
  // }

  // async update(
  //   documentId: string,
  //   input: IngestionInput,
  // ): Promise<IngestionResult> {
  //   // 1. 校验输入
  //   if (!documentId.trim()) {
  //     throw new Error("Document ID cannot be empty");
  //   }

  //   if (!input.filename.trim()) {
  //     throw new Error("Filename cannot be empty");
  //   }

  //   if (!input.content.trim()) {
  //     throw new Error("Document content cannot be empty");
  //   }

  //   // 2. 查询原文档，确认存在
  //   const existingDocument = this.repository.findDocumentById(documentId);

  //   if (!existingDocument) {
  //     throw new Error(`Document not found: ${documentId}`);
  //   }

  //   // 3. 重新切分文本
  //   const textChunks = this.chunker.split(input.content);

  //   if (textChunks.length === 0) {
  //     throw new Error("No chunks generated");
  //   }

  //   // 4. 重新计算所有 Chunk 的向量
  //   const storedChunks: StoredChunk[] = [];

  //   for (let i = 0; i < textChunks.length; i++) {
  //     const content = textChunks[i]!;

  //     const vector = await this.embedding.embed(content, "RETRIEVAL_DOCUMENT");

  //     storedChunks.push({
  //       id: `${documentId}-chunk-${i}`,
  //       documentId,
  //       content,
  //       vector,
  //       metadata: {
  //         filename: input.filename,
  //         chunkIndex: i,
  //       },
  //     });
  //   }

  //   // 5. 保留原文档 ID 和创建时间
  //   const document: DocumentRecord = {
  //     id: existingDocument.id,
  //     name: input.filename,
  //   };

  //   // 6. 原子替换旧文档和旧 Chunk
  //   this.repository.replaceDocumentWithChunks(document, storedChunks);

  //   console.log(
  //     `[Ingestion] Document updated: ${input.filename}, chunks: ${storedChunks.length}`,
  //   );

  //   return {
  //     documentId,
  //     chunkCount: storedChunks.length,
  //   };
  // }
}
