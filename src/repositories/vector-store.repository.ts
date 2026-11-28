import { db } from "../config/database.js";
import type { Database as DatabaseType } from "better-sqlite3";
import type { StoredChunk } from "../types/rag.types.js";

interface DocumentRecord {
  id: string;
  filename: string;
  createdAt: string;
}

export class VectorStoreRepository {
  constructor(private readonly database: DatabaseType = db) {}

  /**
   * 保存一个 Chunk
   */
  save(chunk: StoredChunk): void {
    const stmt = this.database.prepare(`
      INSERT INTO chunks (
        id,
        document_id,
        content,
        vector,
        metadata
      )
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(
      chunk.id,
      chunk.documentId,
      chunk.content,
      JSON.stringify(chunk.vector),
      JSON.stringify(chunk.metadata ?? null),
    );
  }

  /**
   * 保存文档记录
   */
  saveDocument(document: DocumentRecord): void {
    const stmt = this.database.prepare(`
      INSERT INTO documents (
        id,
        filename,
        created_at
      )
      VALUES (?, ?, ?)
    `);

    stmt.run(document.id, document.filename, document.createdAt);
  }

  /**
   * 原子保存文档及其所有 Chunk
   */
  saveDocumentWithChunks(
    document: DocumentRecord,
    chunks: StoredChunk[],
  ): void {
    const transaction = this.database.transaction(() => {
      this.saveDocument(document);

      for (const chunk of chunks) {
        this.save(chunk);
      }
    });

    transaction();
  }

  /**
   * 根据 ID 查询文档
   */
  findDocumentById(documentId: string): DocumentRecord | undefined {
    const row = this.database
      .prepare(
        `
        SELECT id, filename, created_at
        FROM documents
        WHERE id = ?
      `,
      )
      .get(documentId) as
      | {
          id: string;
          filename: string;
          created_at: string;
        }
      | undefined;

    if (!row) {
      return undefined;
    }

    return {
      id: row.id,
      filename: row.filename,
      createdAt: row.created_at,
    };
  }

  /**
   * 查询所有 Chunk
   */
  findAll(): StoredChunk[] {
    const rows = this.database
      .prepare(
        `
        SELECT * FROM chunks
      `,
      )
      .all() as {
      id: string;
      document_id: string;
      content: string;
      vector: string;
      metadata: string | null;
    }[];

    return rows.map((row) => {
      const metadata = row.metadata
        ? (JSON.parse(row.metadata) as Record<string, unknown>)
        : undefined;

      return {
        id: row.id,
        documentId: row.document_id,
        content: row.content,
        vector: JSON.parse(row.vector) as number[],
        ...(metadata ? { metadata } : {}),
      };
    });
  }

  /**
   * 删除指定文档及其关联 Chunk
   */
  deleteDocumentById(documentId: string): void {
    const stmt = this.database.prepare(`
      DELETE FROM documents WHERE id = ?
    `);

    stmt.run(documentId);
  }

  /**
   * 原子替换文档及其所有 Chunk
   */
  replaceDocumentWithChunks(
    document: DocumentRecord,
    chunks: StoredChunk[],
  ): void {
    const transaction = this.database.transaction(() => {
      this.deleteDocumentById(document.id);

      this.saveDocument(document);

      for (const chunk of chunks) {
        this.save(chunk);
      }
    });

    transaction();
  }
}
