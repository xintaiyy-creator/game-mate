import type { LLMService } from "../../interfaces/llm.interface.js";
import type { AnswerGenerationService } from "../../interfaces/answer-generation.interface.js";

import type {
  AggregatedEvidence,
  ChatMessage,
  GeneratedAnswer,
} from "../../types/rag.types.js";

interface LLMAnswerResponse {
  sections: {
    question: string;
    answer: string;
    evidenceIds: string[];
  }[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class DeepSeekAnswerGenerationService implements AnswerGenerationService {
  constructor(private llm: LLMService) {}

  async generate(evidence: AggregatedEvidence): Promise<GeneratedAnswer> {
    if (evidence.coverage === "none") {
      return {
        coverage: "none",
        sections: [],
        unansweredQuestions: evidence.unansweredQuestions,
      };
    }

    const systemPrompt = `
        你是一个专业的游戏攻略问答助手。

        你的任务是根据提供的问题和证据生成准确、简洁的答案。

        必须遵守以下规则：

        1. 只能依据提供的 Evidence 回答，禁止使用外部知识。
        2. 只能回答存在有效证据支持的子问题。
        3. 每个答案部分必须包含 evidenceIds。
        4. evidenceIds 只能引用明确支持当前子问题的 Chunk。
        5. 不允许编造事实、推测或补充未提供的信息。
        6. 无法回答的子问题不要生成答案。
        7. 如果证据不足，只能回答证据明确支持的内容。

        输出要求：
        1. 只返回合法 JSON。
        2. 不要使用 Markdown 代码围栏。
        3. 不要添加 JSON 以外的解释文字。

        JSON 结构：

        {
        "sections": [
            {
            "question": "子问题",
            "answer": "基于证据生成的答案",
            "evidenceIds": ["chunkId1"]
            }
        ]
        }
    `;

    const userPrompt = `请根据以下问题和证据生成答案：
        ${JSON.stringify(
          {
            originalQuestion: evidence.originalQuestion,
            questions: evidence.questions.map((q) => ({
              question: q.question,
              coverage: q.coverage,
            })),
            evidence: evidence.evidence.map((c) => ({
              id: c.chunk.id,
              content: c.chunk.content,
              supportedQuestions: c.supportedQuestions,
            })),
          },
          null,
          2,
        )}。coverage的值complete：证据足以回答该子问题，partial：只能回答证据明确支持的部分，none：禁止生成答案。
    `;

    const messages: ChatMessage[] = [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: userPrompt,
      },
    ];

    const content = await this.llm.chat(messages);
    const parsed: unknown = JSON.parse(content);

    if (!this.isValidResponse(parsed)) {
      throw new Error(`LLM returned invalid response: ${content}`);
    }

    return this.buildGeneratedAnswer(evidence, parsed.sections);
  }

  private isValidResponse(response: unknown): response is LLMAnswerResponse {
    if (!isRecord(response)) {
      return false;
    }

    const sections = response.sections;
    if (!Array.isArray(sections)) {
      return false;
    }

    return sections.every((section) => {
      if (!isRecord(section)) {
        return false;
      }

      const { question, answer, evidenceIds } = section;
      return (
        typeof question === "string" &&
        question.trim().length > 0 &&
        typeof answer === "string" &&
        answer.trim().length > 0 &&
        Array.isArray(evidenceIds) &&
        evidenceIds.length > 0 &&
        evidenceIds.every(
          (id) => typeof id === "string" && id.trim().length > 0,
        )
      );
    });
  }

  private isValidEvidenceReference(
    section: LLMAnswerResponse["sections"][number],
    evidence: AggregatedEvidence,
  ): boolean {
    return section.evidenceIds.every((evidenceId) => {
      const matched = evidence.evidence.find((e) => e.chunk.id === evidenceId);
      if (!matched) {
        return false;
      }
      return matched.supportedQuestions.includes(section.question);
    });
  }

  private buildGeneratedAnswer(
    evidence: AggregatedEvidence,
    sections: LLMAnswerResponse["sections"],
  ): GeneratedAnswer {
    // 1. 筛选有效答案
    const answeredQuestions = new Set<string>();

    const validSections = sections.filter((section) => {
      const questionExists = evidence.questions.some(
        (q) => q.question === section.question,
      );

      if (!questionExists || answeredQuestions.has(section.question)) {
        return false;
      }

      if (!this.isValidEvidenceReference(section, evidence)) {
        return false;
      }

      answeredQuestions.add(section.question);
      return true;
    });

    // 3. 计算最终未回答的问题
    const unansweredQuestions = evidence.questions
      .filter(
        (q) => q.coverage === "none" || !answeredQuestions.has(q.question),
      )
      .map((q) => q.question);

    // 4. 计算最终 Coverage
    const coverage: GeneratedAnswer["coverage"] =
      validSections.length === 0
        ? "none"
        : evidence.coverage === "complete" && unansweredQuestions.length === 0
          ? "complete"
          : "partial";

    // 5. 返回最终结果
    return {
      coverage,
      sections: validSections,
      unansweredQuestions,
    };
  }
}
