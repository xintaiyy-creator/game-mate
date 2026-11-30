import { BM25RetrievalService } from "./services/bm25-retrieval.service.js";

const bm25 = new BM25RetrievalService();

const contents = [
  "灵虚子使用爪击攻击",
  "灵虚子位于观音禅院",
  "广智使用火属性武器",
];

// 第一次构建索引
bm25.build(contents);

// 连续查询
const questions = [
  "灵虚子有哪些攻击方式",
  "灵虚子位于哪里",
  "广智使用什么属性的武器",
];

for (const query of questions) {
  const results = bm25.search({
    query,
    topK: 3,
  });

  console.log(`问题：${query}`);
  console.table(results);
}

bm25.build(["黑熊精位于黑风洞", "黑熊精使用火焰攻击"]);

console.table(
  bm25.search({
    query: "黑熊精使用什么攻击",
    topK: 2,
  }),
);
