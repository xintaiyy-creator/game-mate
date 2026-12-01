import type { LLMService } from "../interfaces/llm.interface.js";

import { LLMQueryDecompositionService } from "../services/rag/llm-query-decomposition.service.js";

const mockLLM: LLMService = {
  async chat(messages) {
    const query = messages[messages.length - 1]?.content ?? "";

    if (query.includes("血量")) {
      return JSON.stringify({
        questions: [
          "灵虚子的血量是多少？",
          "灵虚子的攻击方式有哪些？",
          "灵虚子位于哪里？",
        ],
      });
    }

    return JSON.stringify({
      questions: ["灵虚子有哪些攻击方式？"],
    });
  },
};

async function main() {
  const service = new LLMQueryDecompositionService(mockLLM);

  const queries = [
    "灵虚子的血量、攻击方式和所在位置分别是什么？",
    "灵虚子有哪些攻击方式？",
  ];

  for (const query of queries) {
    console.log("\n原始问题：", query);

    const questions = await service.decompose(query);

    console.log("拆解结果：");
    console.table(questions);
  }
}

await main();
