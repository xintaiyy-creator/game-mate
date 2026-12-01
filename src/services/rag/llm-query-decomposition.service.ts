import type { LLMService } from "../../interfaces/llm.interface.js";
import type { QueryDecompositionService } from "../../interfaces/query-decomposition.interface.js";

import type { ChatMessage } from "../../types/rag.types.js";

export class LLMQueryDecompositionService implements QueryDecompositionService {
  constructor(private llm: LLMService) {}

  async decompose(query: string): Promise<string[]> {
    if (!query.trim()) {
      throw new Error("Query cannot be empty");
    }

    const messages: ChatMessage[] = [
      {
        role: "system",
        content: `
你是一个专业的问题拆解助手。

你的任务是将用户的复杂问题拆分成多个独立的信息需求。

规则：
1. 如果问题只包含一个信息需求，原样保留，不拆分。
2. 如果问题包含多个独立信息需求，将它们分别拆分。
3. 每个子问题必须保留必要的实体名称和上下文。
4. 不要回答用户的问题，只负责拆解。
5. 不要遗漏任何信息需求。
6. 不要生成重复的子问题。
7. 最多生成5个子问题。

只能返回 JSON，不要输出 Markdown 或解释。

输出格式：
{
  "questions": [
    "问题1",
    "问题2"
  ]
}
        `,
      },
      {
        role: "user",
        content: query,
      },
    ];

    const response = await this.llm.chat(messages);

    let parsed: { questions: string[] };

    try {
      parsed = JSON.parse(response) as { questions: string[] };
    } catch {
      throw new Error(`Query decomposition returned invalid JSON: ${response}`);
    }

    if (!Array.isArray(parsed.questions)) {
      throw new Error("Questions must be an array");
    }

    const questions = [
      ...new Set(
        parsed.questions
          .filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0,
          )
          .map((item) => item.trim()),
      ),
    ];

    if (questions.length === 0) {
      throw new Error("No valid questions returned");
    }

    if (questions.length > 5) {
      throw new Error("Too many decomposed questions");
    }

    return questions;
  }
}
