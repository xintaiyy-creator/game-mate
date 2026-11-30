import type { HybridRetrievalService } from "./hybrid-retrieval.service.ts";
import type { RerankService } from "./rerank.service.ts";
import type { LLMService } from "./llm.service.ts";
import type { ChatMessage } from "../types/rag.types.ts";

export class RAGService {
  private readonly similarityThreshold = 0.75;
  constructor(
    private retrieval: HybridRetrievalService,
    private rerank: RerankService,
    private llm: LLMService,
  ) {}

  async answer(query: string): Promise<string> {
    // 2. Hybrid Retrieval：向量检索 + BM25 + RRF
    const candidates = await this.retrieval.search({
      query,
      topK: 10,
    });

    console.log("\n[RAG] Hybrid Retrieval / RRF 融合结果：");

    candidates.forEach((item, index) => {
      console.log(
        `${index + 1}. ${item.id}` +
          ` | Vector Rank: ${item.vectorRank ?? "-"}` +
          ` | Keyword Rank: ${item.keywordRank ?? "-"}` +
          ` | RRF Score: ${item.rrfScore.toFixed(6)}`,
      );
    });

    // 3. Rerank：重新排序
    const reranked = await this.rerank.rerank({
      query,
      candidates,
      topN: 3,
    });

    console.log("\n[RAG] DeepSeek Rerank 重排序结果：");

    reranked.forEach((item, index) => {
      console.log(
        `${index + 1}. ${item.id}` +
          ` | RRF Score: ${item.rrfScore.toFixed(6)}` +
          ` | Rerank Score: ${item.rerankScore.toFixed(4)}`,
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
你是企业知识库问答助手。

请严格依据提供的资料回答。
如果资料没有包含答案，请明确告知用户。
不要编造资料中不存在的信息。
      `,
      },
      {
        role: "user",
        content: `
用户问题：
${query}

检索到的资料：
${context}
      `,
      },
    ];

    // 6. 调用 LLM
    return this.llm.chat(messages);
  }
}
