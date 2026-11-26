import type { EmbeddingService } from "./embedding.service.ts";

import type { RetrievalService } from "./retrieval.service.ts";

import type { RerankService } from "./rerank.service.ts";

import type { LLMService } from "./llm.service.ts";

import type { ChatMessage } from "../types/rag.types.ts";

export class RAGService {
  private readonly similarityThreshold = 0.75;
  constructor(
    private embedding: EmbeddingService,
    private retrieval: RetrievalService,
    private rerank: RerankService,
    private llm: LLMService,
  ) {}

  async answer(query: string): Promise<string> {
    // 1. 用户问题向量化
    const queryVector = await this.embedding.embed(query);

    // 2. 从知识库召回候选
    const candidates = await this.retrieval.search({
      query,
      queryVector,
      topK: 10,
    });

    const maxScore = Math.max(...candidates.map((item) => item.score));

    // if (maxScore < this.similarityThreshold) {
    //   return "知识库中没有找到足够相关的资料，暂时无法回答这个问题。";
    // }

    // 3. 对候选进行重排序
    const reranked = await this.rerank.rerank({
      query,
      candidates,
      topN: 3,
    });

    console.log("\n[RAG] Hybrid Retrieval / RRF 融合结果：");

    candidates.forEach((item, index) => {
      const vectorRank = item.metadata?.vectorRank ?? "-";
      const keywordRank = item.metadata?.keywordRank ?? "-";
      const rrfScore = item.metadata?.rrfScore;

      console.log(
        `${index + 1}. ${item.id}` +
          ` | Vector Rank: ${vectorRank}` +
          ` | Keyword Rank: ${keywordRank}` +
          ` | RRF Score: ${
            typeof rrfScore === "number"
              ? rrfScore.toFixed(5)
              : item.score.toFixed(5)
          }`,
      );
    });

    console.log("\n[RAG] Rerank 重排序结果：");

    reranked.forEach((item, index) => {
      console.log(
        `${index + 1}. ${item.id} | Rerank 分数：${item.rerankScore?.toFixed(4)}`,
      );
    });

    // 4. 组装上下文
    const context = reranked
      .map((item, index) => `[资料${index + 1}]\n${item.content}`)
      .join("\n\n");

    // 5. 组装 Prompt
    const messages: ChatMessage[] = [
      {
        role: "system",
        content: `
你是企业制度问答助手。

请严格依据提供的制度资料回答。
如果资料没有包含答案，请明确告知用户，
不要编造制度内容。
        `,
      },
      {
        role: "user",
        content: `
用户问题：
${query}

检索到的制度资料：
${context}
        `,
      },
    ];

    // 6. 调用 LLM
    return this.llm.chat(messages);
  }
}
