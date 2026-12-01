import type { RetrievalService } from "../../interfaces/retrieval.interface.js";
import type { RerankService } from "../../interfaces/rerank.interface.js";
import type { LLMService } from "../../interfaces/llm.interface.js";
import type { ChatMessage } from "../../types/rag.types.js";

export class RAGService {
  private readonly similarityThreshold = 0.75;
  private readonly answerabilityThreshold = 0.8;
  constructor(
    private retrieval: RetrievalService,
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

    console.log("\n[RAG] Rerank 详细分析：");

    reranked.forEach((item, index) => {
      console.log({
        rank: index + 1,
        rerankScore: item.rerankScore,
        headingPath: item.metadata?.headingPath,
        content: item.content,
      });
    });

    const maxRerankScore = reranked.reduce(
      (max, item) => Math.max(max, item.rerankScore ?? 0),
      0,
    );

    console.log(`[RAG] 最高 Rerank 分数：${maxRerankScore.toFixed(4)}`);

    if (maxRerankScore < this.answerabilityThreshold) {
      console.log("[RAG] 判断结果：知识库没有足够相关的答案资料");

      return "根据当前知识库资料，无法回答这个问题。";
    }

    // 4. 组装上下文
    const context = reranked
      .map((item, index) => {
        const headingPath = item.metadata?.headingPath;

        const headingText = Array.isArray(headingPath)
          ? headingPath
              .map((item) => {
                if (
                  typeof item === "object" &&
                  item !== null &&
                  "content" in item &&
                  typeof item.content === "string"
                ) {
                  return item.content;
                }

                return "";
              })
              .filter(Boolean)
              .join(" > ")
          : "";

        return `
[资料${index + 1}]
所属章节：${headingText}
正文：
${item.content}
`;
      })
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
