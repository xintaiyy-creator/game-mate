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

  rerankScore?: number;
}

export interface RerankedRetrievalResult extends HybridRetrievalResult {
  rerankScore: number;
}

export interface QuestionEvidence {
  // 当前子问题
  question: string;

  // 是否存在有效证据
  hasEvidence: boolean;

  // 支持该问题的资料
  evidence: HybridRetrievalResult[];

  // 判断理由
  reason: string;
}

export interface MultiQueryRAGService {
  answer(query: string): Promise<QuestionEvidence[]>;
}
