import { MarkdownParser } from "../services/ingestion/markdown-parser.js";
import { SemanticChunker } from "../services/ingestion/semantic-chunker.service.js";
import type { DocumentBlock } from "../types/document.types.js";

const semanticChunker = new SemanticChunker();

// const blocks: DocumentBlock[] = [
//   {
//     type: "heading",
//     content: "黑风山",
//     level: 2,
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
// ];

// const blocks: DocumentBlock[] = [
//   {
//     type: "paragraph",
//     content:
//       "黑风山，豆腐奥企鹅服阿里客服囧啊，asdjfoiawef\nDJ范玮琪离开交完费哦减肥累计累计。安富利jawIEof，，连接爱山东覅教案违法",
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
// ];

// const blocks: DocumentBlock[] = [
//   {
//     type: "paragraph",
//     content: "黑".repeat(800),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
// ];

// const blocks: DocumentBlock[] = [
//   {
//     type: "paragraph",
//     content: "黑".repeat(500),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
//   {
//     type: "paragraph",
//     content: "白".repeat(400),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
//   {
//     type: "paragraph",
//     content: "大".repeat(300),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
// ];

// const blocks: DocumentBlock[] = [
//   {
//     type: "paragraph",
//     content: "黑".repeat(1500),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
//   {
//     type: "paragraph",
//     content: "白".repeat(400),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
//   {
//     type: "paragraph",
//     content: "大".repeat(300),
//     headingPath: [{ level: 2, content: "黑风山" }],
//   },
// ];

const blocks: DocumentBlock[] = [
  {
    type: "list",
    items: ["黑".repeat(1500), "白".repeat(1300), "大".repeat(100)],
    ordered: false,
    headingPath: [{ level: 2, content: "黑风山" }],
  },
];

// console.dir(semanticChunker.split(blocks), { depth: null });

const orderedList: DocumentBlock = {
  type: "list",
  ordered: true,
  items: ["黑".repeat(1500), "白".repeat(1300), "大".repeat(100)],
  headingPath: [{ level: 3, content: "灵虚子" }],
};

const result = semanticChunker.split([orderedList]);
console.log(
  result.map((chunk) => ({
    length: chunk.content.length,
    preview: chunk.content.slice(0, 20),
  })),
);

console.log(
  "长度检查：",
  result.every((chunk) => chunk.content.length <= 800),
);

// console.table(
//   result.map((chunk) => ({
//     chunkIndex: chunk.chunkIndex,
//     length: chunk.content.length,
//     headingPath: chunk.headingPath
//       .map((item) => item.content)
//       .join(" > "),
//   })),
// );
