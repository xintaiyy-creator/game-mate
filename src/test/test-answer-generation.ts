import type { LLMService } from "../interfaces/llm.interface.js";
import { DeepSeekAnswerGenerationService } from "../services/rag/deepseek-answer-generation.service.js";
import type { AggregatedEvidence } from "../types/rag.types.js";

const t1 = JSON.stringify({
  sections: [
    {
      question: "灵虚子位于哪里？",
      answer: "灵虚子位于观音禅院。",
      evidenceIds: ["chunk-INVALID"],
    },
    {
      question: "灵虚子的攻击方式是什么？",
      answer: "灵虚子使用爪击和扑击。",
      evidenceIds: ["chunk-B"],
    },
  ],
});

const t2 = JSON.stringify({
  sections: [
    {
      question: "灵虚子位于哪里？",
      answer: "灵虚子位于观音禅院。",
      evidenceIds: ["chunk-B"],
    },
    {
      question: "灵虚子的攻击方式是什么？",
      answer: "灵虚子使用爪击和扑击。",
      evidenceIds: ["chunk-B"],
    },
  ],
});

const t3 = JSON.stringify({
  sections: [
    {
      question: "灵虚子位于哪里？",
      answer: "灵虚子位于观音禅院。",
      evidenceIds: ["chunk-A", "chunk-B"],
    },
    {
      question: "灵虚子的攻击方式是什么？",
      answer: "灵虚子使用爪击和扑击。",
      evidenceIds: ["chunk-B"],
    },
  ],
});

const t4 = JSON.stringify({
  sections: [
    {
      question: "灵虚子位于哪里？",
      answer: "灵虚子位于观音禅院。",
      evidenceIds: ["chunk-A"],
    },
  ],
});

const t5 = JSON.stringify({
  sections: [],
});

const mockLLM: LLMService = {
  async chat() {
    return t5;
  },
};

const mockEvidence: AggregatedEvidence = {
  originalQuestion: "灵虚子的攻击方式和位置是什么？",
  coverage: "complete",

  questions: [
    {
      question: "灵虚子位于哪里？",
      hasEvidence: true,
      coverage: "complete",
      evidence: [],
      reason: "找到位置证据",
    },
    {
      question: "灵虚子的攻击方式是什么？",
      hasEvidence: true,
      coverage: "complete",
      evidence: [],
      reason: "找到攻击方式证据",
    },
  ],

  evidence: [
    {
      chunk: {
        id: "chunk-A",
        documentId: "doc-1",
        chunkIndex: 0,
        content: "灵虚子位于观音禅院。",
        metadata: {},
        rrfScore: 0.9,
      },
      supportedQuestions: ["灵虚子位于哪里？"],
    },
    {
      chunk: {
        id: "chunk-B",
        documentId: "doc-1",
        chunkIndex: 1,
        content: "灵虚子使用爪击和扑击。",
        metadata: {},
        rrfScore: 0.8,
      },
      supportedQuestions: ["灵虚子的攻击方式是什么？"],
    },
  ],

  unansweredQuestions: [],
};

const service = new DeepSeekAnswerGenerationService(mockLLM);

const result = await service.generate(mockEvidence);

console.dir(`最终答案：${JSON.stringify(result)}`, { depth: null });
