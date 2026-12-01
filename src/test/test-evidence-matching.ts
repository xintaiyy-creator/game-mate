import type { LLMService } from "../interfaces/llm.interface.js";

import { LLMEvidenceMatchingService } from "../services/rag/llm-evidence-matching.service.js";

import type { HybridRetrievalResult } from "../types/rag.types.js";

const candidates: HybridRetrievalResult[] = [
  {
    id: "chunk-001",
    documentId: "doc-001",
    chunkIndex: 1,
    content: "灵虚子位于观音禅院。",
    rrfScore: 0.032,
    rerankScore: 0.8,
    metadata: {
      headingPath: [{ level: 2, content: "灵虚子" }],
    },
  },
  {
    id: "chunk-002",
    documentId: "doc-001",
    chunkIndex: 2,
    content: "- 爪击\n- 扑击\n- 撕咬",
    rrfScore: 0.031,
    rerankScore: 0.9,
    metadata: {
      headingPath: [
        { level: 2, content: "灵虚子" },
        { level: 3, content: "灵虚子的攻击方式" },
      ],
    },
  },
];

const mockLLM: LLMService = {
  async chat(messages) {
    const prompt = messages[messages.length - 1]?.content ?? "";

    if (prompt.includes("血量")) {
      return JSON.stringify({
        hasEvidence: false,
        evidenceIds: [],
        reason: "候选资料没有包含血量信息",
      });
    }

    return JSON.stringify({
      hasEvidence: true,
      evidenceIds: ["chunk-002"],
      reason: "资料明确列出了灵虚子的攻击方式",
    });
  },
};

async function main() {
  const service = new LLMEvidenceMatchingService(mockLLM);

  const questions = ["灵虚子的血量是多少？", "灵虚子有哪些攻击方式？"];

  for (const question of questions) {
    const result = await service.match({
      question,
      candidates,
    });

    console.log("\n问题：", question);
    console.dir(result, { depth: null });
  }
}

await main();
