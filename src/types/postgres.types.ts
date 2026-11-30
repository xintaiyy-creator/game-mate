export interface DocumentRecord {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateChunkRecord {
  documentId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
  metadata?: Record<string, unknown>;
}

export interface ChunkRecord {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
  metadata: Record<string, unknown>;
}

export interface SimilarChunkRecord {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  metadata: Record<string, unknown>;
  distance: number;
}
