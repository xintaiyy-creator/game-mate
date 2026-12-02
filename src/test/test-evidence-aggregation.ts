import { EvidenceAggregationServiceImpl } from "../services/rag/evidence-aggregation.service.js";

import type { QuestionEvidence } from "../types/rag.types.js";

const aggregation = new EvidenceAggregationServiceImpl();

// 使用空证据测试 Coverage 规则时，
// complete / partial 需要提供有效证据。
// 这里先测试无答案情况。
// const noneResult: QuestionEvidence[] = [
//   {
//     question: "灵虚子的血量是多少？",
//     hasEvidence: false,
//     coverage: "none",
//     evidence: [],
//     reason: "没有血量信息",
//   },
//   {
//     question: "灵虚子的掉落物是什么？",
//     hasEvidence: false,
//     coverage: "none",
//     evidence: [],
//     reason: "没有掉落物信息",
//   },
// ];

// const result = aggregation.aggregate({
//   originalQuestion: "灵虚子的血量和掉落物是什么？",
//   results: noneResult,
// });

// console.dir(result, {
//   depth: null,
//   colors: true,
// });

// 模拟一个数据库 Chunk
const sharedChunk = {
  id: "chunk-001",
  documentId: "doc-001",
  chunkIndex: 1,
  content: "灵虚子位于观音禅院，会使用爪击和扑击。",
  metadata: {
    headingPath: [{ level: 2, content: "灵虚子" }],
  },
  rrfScore: 0.032,
};

// 两个子问题共享同一个 Chunk
const mixedResults: QuestionEvidence[] = [
  {
    question: "灵虚子位于哪里？",
    hasEvidence: true,
    coverage: "complete",
    evidence: [sharedChunk],
    reason: "资料明确说明其位置",
  },
  {
    question: "灵虚子的攻击方式有哪些？",
    hasEvidence: true,
    coverage: "complete",
    evidence: [sharedChunk],
    reason: "资料明确说明其攻击方式",
  },
  {
    question: "灵虚子的血量是多少？",
    hasEvidence: false,
    coverage: "none",
    evidence: [],
    reason: "资料没有血量信息",
  },
];

const mixedResult = aggregation.aggregate({
  originalQuestion: "灵虚子的血量、攻击方式和位置是什么？",
  results: mixedResults,
});

console.dir(mixedResult, {
  depth: null,
  colors: true,
});
