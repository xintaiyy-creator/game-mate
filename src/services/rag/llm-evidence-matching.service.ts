import type { LLMService } from "../../interfaces/llm.interface.js";
import type { EvidenceMatchingService } from "../../interfaces/evidence-matching.interface.js";

import type {
  ChatMessage,
  QuestionEvidence,
  HybridRetrievalResult,
} from "../../types/rag.types.js";

interface EvidenceMatchResponse {
  hasEvidence: boolean;
  evidenceIds: string[];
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
        reason: "没有检索到候选资料",
      };
    }

    // 1. 初步过滤
    const threshold = 0.5;

    const filteredCandidates = candidates.filter(
      (item) => (item.rerankScore ?? 0) >= threshold,
    );

    if (filteredCandidates.length === 0) {
      return {
        question,
        hasEvidence: false,
        evidence: [],
        reason: "候选资料相关性不足",
      };
    }

    // 2. 构造 Prompt
    const messages: ChatMessage[] = [
      {
        role: "system",
        content: `
你是一个专业的知识库证据判断助手。

你的任务是判断候选资料是否真正包含回答用户问题所需要的信息。

判断规则：
1. 只根据候选资料判断，不允许使用外部知识。
2. 资料与问题相关，不代表资料一定能够回答问题。
3. 必须检查资料是否提供了直接支持答案的信息。
4. headingPath 可以帮助判断资料所属实体和章节。
5. 不允许根据常识推测资料中不存在的信息。
6. 只选择真正支持答案的资料。
7. 如果没有有效证据，hasEvidence 必须为 false。
8. 如果存在有效证据，返回对应的资料 ID。
9. reason 简要说明判断依据。

只能返回 JSON，不要输出 Markdown 或解释。

输出格式：
{
  "hasEvidence": true,
  "evidenceIds": ["chunk-001"],
  "reason": "资料明确包含问题所需的信息"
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

    if (
      typeof parsed.hasEvidence !== "boolean" ||
      !Array.isArray(parsed.evidenceIds) ||
      typeof parsed.reason !== "string"
    ) {
      throw new Error("Invalid Evidence Matching response");
    }

    // 5. 校验返回的 ID
    const candidateMap = new Map(
      filteredCandidates.map((item) => [item.id, item]),
    );

    const evidence = [...new Set(parsed.evidenceIds)]
      .filter((id) => typeof id === "string")
      .map((id) => candidateMap.get(id))
      .filter((item): item is HybridRetrievalResult => item !== undefined);

    // 6. 最终结果
    const hasEvidence = parsed.hasEvidence && evidence.length > 0;

    return {
      question,
      hasEvidence,
      evidence: hasEvidence ? evidence : [],
      reason: parsed.reason,
    };
  }
}
