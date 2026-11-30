/**
 * 对话消息
 */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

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

export interface HybridRetrievalResult {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  metadata: Record<string, unknown>;

  vectorRank?: number;
  keywordRank?: number;

  vectorDistance?: number;
  keywordScore?: number;

  rrfScore: number;
}

export interface RerankedRetrievalResult extends HybridRetrievalResult {
  rerankScore: number;
}
