/**
 * 对话消息
 */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * 知识库检索结果
 */
export interface RetrievalResult {
  id: string;
  content: string;
  // 原始检索相似度
  score: number;
  // 文档来源
  metadata?: Record<string, unknown>;
  // Rerank 后的相关性分数
  rerankScore?: number;
}

/**
 * 已持久化的 Chunk
 */
export interface StoredChunk {
  id: string;
  documentId: string;
  content: string;
  embedding: number[];
  metadata?: Record<string, unknown>;
}
