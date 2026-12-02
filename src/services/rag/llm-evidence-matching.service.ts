import type { LLMService } from "../../interfaces/llm.interface.js";
import type { EvidenceMatchingService } from "../../interfaces/evidence-matching.interface.js";

import type {
  ChatMessage,
  QuestionEvidence,
  HybridRetrievalResult,
} from "../../types/rag.types.js";

interface EvidenceMatchResponse {
  coverage: "complete" | "partial" | "none";
  evidence: {
    id: string;
  }[];
  reason: string;
}

export class LLMEvidenceMatchingService implements EvidenceMatchingService {
  constructor(private llm: LLMService) {}

  async match(params: {
    question: string;
    candidates: HybridRetrievalResult[];
  }): Promise<QuestionEvidence> {
    const { question, candidates } = params;

    if (!question.trim()) {
      throw new Error("Question cannot be empty");
    }

    if (candidates.length === 0) {
      return {
        question,
        hasEvidence: false,
        evidence: [],
        coverage: "none",
        reason: "没有检索到候选资料",
      };
    }

    // 1. 根据 Rerank 分数初步过滤
    const threshold = 0.5;

    const filteredCandidates = candidates.filter(
      (item) => (item.rerankScore ?? 0) >= threshold,
    );

    if (filteredCandidates.length === 0) {
      return {
        question,
        hasEvidence: false,
        evidence: [],
        coverage: "none",
        reason: "候选资料相关性不足",
      };
    }

    // 2. 构造 Prompt
    const messages: ChatMessage[] = [
      {
        role: "system",
        content: `
你是一个专业的知识库证据匹配助手。

你的任务是判断候选资料是否能够支持回答用户问题。

判断规则：

1. 只根据候选资料的实际内容判断。
2. 不允许使用外部知识补充事实。
3. complete：资料能够完整回答问题。
4. partial：资料只能回答问题的一部分。
5. none：资料没有提供有效答案。
6. 优先选择直接回答问题、信息完整的资料。
7. 不要因为资料与问题主题相关，就认为它能够回答问题。
8. 不要把多个资料中不存在的事实拼接出来。
9. reason 必须能够被最终返回的 evidence 直接支持。
10. evidence 只能包含实际支持问题的候选资料。
11. 如果没有有效证据，coverage 必须为 none，evidence 返回空数组。
12. 只能返回候选资料中真实存在的 ID。

只能返回 JSON，不要输出 Markdown 或解释。

输出格式：

{
  "coverage": "complete",
  "evidence": [
    {
      "id": "chunk-001"
    }
  ],
  "reason": "判断理由"
}
`,
      },
      {
        role: "user",
        content: `
用户问题：
${question}

候选资料：
${JSON.stringify(
  filteredCandidates.map((item) => ({
    id: item.id,
    headingPath: item.metadata?.headingPath ?? [],
    content: item.content,
    rerankScore: item.rerankScore,
  })),
  null,
  2,
)}
`,
      },
    ];

    // 3. 调用 LLM
    const response = await this.llm.chat(messages);

    // 4. 解析 JSON
    let parsed: EvidenceMatchResponse;

    try {
      parsed = JSON.parse(response) as EvidenceMatchResponse;
    } catch {
      throw new Error(`Evidence Matching returned invalid JSON: ${response}`);
    }

    // 5. 校验返回结构
    if (
      !parsed ||
      !["complete", "partial", "none"].includes(parsed.coverage) ||
      !Array.isArray(parsed.evidence) ||
      typeof parsed.reason !== "string"
    ) {
      throw new Error("Invalid Evidence Matching response");
    }

    // 6. 校验 Evidence ID
    const candidateMap = new Map(
      filteredCandidates.map((item) => [item.id, item]),
    );

    const evidence = [
      ...new Set(
        parsed.evidence
          .filter(
            (item): item is { id: string } =>
              item !== null &&
              typeof item === "object" &&
              typeof item.id === "string",
          )
          .map((item) => item.id),
      ),
    ]
      .map((id) => candidateMap.get(id))
      .filter((item): item is HybridRetrievalResult => item !== undefined);

    // 7. 根据实际证据进行最终校验
    const coverage = evidence.length === 0 ? "none" : parsed.coverage;

    const hasEvidence = coverage !== "none";

    return {
      question,
      hasEvidence,
      coverage,
      evidence: hasEvidence ? evidence : [],
      reason:
        evidence.length === 0
          ? parsed.reason || "没有找到有效证据"
          : parsed.reason,
    };
  }
}
