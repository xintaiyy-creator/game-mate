import type {
  CreateChunkRecord,
  DocumentRecord,
  ChunkRecord,
  SimilarChunkRecord,
} from "../types/postgres.types.js";
import type { Pool, PoolClient } from "pg";

export interface ChunkRow {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  embedding: string;
  metadata: Record<string, unknown>;
}

export class PostgresRepository {
  constructor(private readonly pool: Pool) {}

  findDocumentById(id: string): Promise<DocumentRecord | null> {
    const query = `SELECT id,name,created_at AS "createdAt",updated_at AS "updatedAt" FROM documents WHERE id = $1`;
    return this.pool.query<DocumentRecord>(query, [id]).then((result) => {
      const document = result.rows[0];
      if (!document) {
        return null;
      }
      return document;
    });
  }

  async findDocumentByIdForUpdate(
    id: string,
    client: PoolClient,
  ): Promise<DocumentRecord | null> {
    const query = `
    SELECT
      id,
      name,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM documents
    WHERE id = $1
    FOR UPDATE
  `;

    const result = await client.query<DocumentRecord>(query, [id]);

    return result.rows[0] ?? null;
  }

  async createDocument(
    name: string,
    client: PoolClient,
  ): Promise<DocumentRecord> {
    const query = `INSERT INTO documents (name) VALUES ($1) RETURNING id,name,created_at AS "createdAt",updated_at AS "updatedAt"`;
    const result = await client.query<DocumentRecord>(query, [name]);
    const document = result.rows[0];
    if (!document) {
      throw new Error("Failed to create document");
    }
    return document;
  }

  deleteDocumentById(id: string, client: PoolClient): Promise<void> {
    const query = `DELETE FROM documents WHERE id = $1`;
    return client.query(query, [id]).then((result) => {
      if (result.rowCount === 0) {
        throw new Error(`Document with id ${id} not found`, {
          cause: { code: "DOCUMENT_NOT_FOUND" },
        });
      }
    });
  }

  findChunksByDocumentId(documentId: string): Promise<ChunkRecord[]> {
    const query = `SELECT id,document_id AS "documentId",content,chunk_index AS "chunkIndex",embedding,metadata FROM chunks WHERE document_id = $1 ORDER BY chunk_index ASC`;
    return this.pool.query<ChunkRow>(query, [documentId]).then((result) => {
      const chunks = result.rows.map((row) => ({
        ...row,
        embedding: JSON.parse(row.embedding) as number[],
      }));
      return chunks;
    });
  }

  async findAllChunks(): Promise<ChunkRecord[]> {
    const query = `
    SELECT
      id,
      document_id AS "documentId",
      chunk_index AS "chunkIndex",
      content,
      embedding,
      metadata
    FROM chunks
    ORDER BY document_id, chunk_index
  `;

    const result = await this.pool.query<ChunkRow>(query);

    return result.rows.map((row) => ({
      ...row,
      embedding: JSON.parse(row.embedding) as number[],
    }));
  }

  async deleteChunksByDocumentId(
    documentId: string,
    client: PoolClient,
  ): Promise<void> {
    const query = `
    DELETE FROM chunks
    WHERE document_id = $1
  `;

    await client.query(query, [documentId]);
  }

  async createChunks(
    chunks: CreateChunkRecord[],
    client: PoolClient,
  ): Promise<void> {
    if (chunks.length === 0) {
      return;
    }
    const values = Array.from({ length: chunks.length }, (_, i) => {
      return `($${i * 5 + 1},$${i * 5 + 2},$${i * 5 + 3},$${i * 5 + 4}::vector,$${i * 5 + 5}::jsonb)`;
    });
    const params = chunks.flatMap((chunk) => [
      chunk.documentId,
      chunk.chunkIndex,
      chunk.content,
      `[${chunk.embedding.join(",")}]`,
      JSON.stringify(chunk.metadata ?? {}),
    ]);

    const query = `INSERT INTO chunks (document_id,chunk_index,content,embedding,metadata) VALUES ${values.join(",")}`;
    await client.query(query, params);
  }

  async searchSimilarChunks(params: {
    queryVector: number[];
    topK: number;
    documentId?: string;
  }): Promise<SimilarChunkRecord[]> {
    if (!Number.isInteger(params.topK) || params.topK <= 0) {
      throw new Error("topK 必须是正整数");
    }
    if (params.queryVector.length !== 768) {
      throw new Error("queryVector 长度必须等于 768");
    }
    if (!params.queryVector.every(Number.isFinite)) {
      throw new Error("queryVector 包含非法数值");
    }
    const queryVectorString = `[${params.queryVector.join(",")}]`;
    const query = `SELECT id,document_id AS "documentId",chunk_index AS "chunkIndex",content,metadata,embedding <=> $1::vector AS distance FROM chunks WHERE ($3::uuid IS NULL OR document_id = $3::uuid) ORDER BY embedding <=> $1::vector ASC LIMIT $2`;

    const result = await this.pool.query<SimilarChunkRecord>(query, [
      queryVectorString,
      params.topK,
      params.documentId ?? null,
    ]);
    return result.rows;
  }

  async updateDocument(
    id: string,
    name: string,
    client: PoolClient,
  ): Promise<DocumentRecord> {
    const query = `
    UPDATE documents
    SET
      name = $2,
      updated_at = NOW()
    WHERE id = $1
    RETURNING
      id,
      name,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
  `;

    const result = await client.query<DocumentRecord>(query, [id, name]);

    const document = result.rows[0];

    if (!document) {
      throw new Error(`Document with id ${id} not found`);
    }

    return document;
  }
}
