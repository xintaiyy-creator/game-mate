import { MarkdownParser } from "./services/parsers/markdown-parser.js";
import { SemanticChunker } from "./services/semantic-chunker.service.js";
import type { DocumentBlock } from "./types/document.types.js";

// const parser = new MarkdownParser();
// const markdown = `### 灵虚子
//  灵虚子位于观音禅院。
//  - 爪击
//  - 扑击
//  灵虚子攻击结束后会出现硬直。
// ### 广智
//  广智使用火属性武器。`;

// const result = parser.parse(markdown);
// console.dir(result, { depth: null });

const semanticChunker = new SemanticChunker();
// console.dir(semanticChunker.split(result), { depth: null });

// const headingPath = [{ level: 3, content: "灵虚子" }];

// function createParagraph(length: number): DocumentBlock {
//   return {
//     type: "paragraph",
//     content: "甲".repeat(length),
//     headingPath,
//   };
// }

// const testCases = [
//   {
//     name: "测试1：超过最大长度",
//     blocks: [createParagraph(600), createParagraph(300)],
//   },
//   {
//     name: "测试2：刚好达到最大长度",
//     blocks: [createParagraph(600), createParagraph(198)],
//   },
//   {
//     name: "测试3：单个Block未超过限制",
//     blocks: [createParagraph(700)],
//   },
// ];

// for (const testCase of testCases) {
//   const result = semanticChunker.split(testCase.blocks);

//   console.log(testCase.name);

//   console.log(
//     result.map((chunk) => ({
//       chunkIndex: chunk.chunkIndex,
//       length: chunk.content.length,
//     })),
//   );
// }

// const blocks: DocumentBlock[] = [
//   createParagraph(300),
//   createParagraph(1200),
//   createParagraph(200),
// ];

// console.dir(semanticChunker.split([]), { depth: null });

const headingPath = [{ level: 3, content: "灵虚子" }];

const longList: DocumentBlock = {
  type: "list",
  ordered: false,
  items: ["甲".repeat(300), "乙".repeat(300), "丙".repeat(300)],
  headingPath,
};

const result = semanticChunker.split([longList]);

console.log(
  result.map((chunk) => ({
    chunkIndex: chunk.chunkIndex,
    length: chunk.content.length,
    contentPreview: chunk.content.slice(0, 20),
  })),
);
