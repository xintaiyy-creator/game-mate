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

  // 证据充分程度
  coverage: "complete" | "partial" | "none";

  // 支持该问题的资料
  evidence: HybridRetrievalResult[];

  // 判断理由
  reason: string;
}

export interface AggregatedEvidence {
  originalQuestion: string;

  // 整体证据覆盖程度
  coverage: "complete" | "partial" | "none";

  // 所有子问题的判断结果
  questions: QuestionEvidence[];

  // 去重后的证据
  evidence: {
    chunk: HybridRetrievalResult;

    // 该 Chunk 支持哪些子问题
    supportedQuestions: string[];
  }[];

  // 没有答案的子问题
  unansweredQuestions: string[];
}

export interface GeneratedAnswer {
  // 最终答案的覆盖程度
  coverage: "complete" | "partial" | "none";

  // 按子问题组织的答案
  sections: {
    question: string;
    answer: string;
    evidenceIds: string[];
  }[];

  // 未能回答的问题
  unansweredQuestions: string[];
}
