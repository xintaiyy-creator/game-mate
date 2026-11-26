// import { Chunker } from "./services/chunker.service.js";

// const chunker = new Chunker(100, 20);

// const text = "普通员工国内出差住宿标准为500元/晚。" .repeat(20);

// const chunks = chunker.split(text);

// console.log("原始文本长度：", Array.from(text.trim()).length);
// console.log("Chunk 数量：", chunks.length);

// chunks.forEach((chunk, index) => {
//   console.log(`Chunk ${index + 1} 长度：`, Array.from(chunk).length);
//   console.log(chunk);
// });

import assert from "node:assert/strict";
import { MarkdownParser } from "./services/parsers/markdown-parser.js";

const parser = new MarkdownParser();
const markdown = `## 灵虚子
灵虚子位于观音禅院。
### 广智
广智使用火属性武器。`;

const result = parser.parse(markdown);
console.dir(result, { depth: null });
// assert.equal(result.length, 6);

// assert.equal(result[0]?.type, "heading");
// assert.equal(result[1]?.type, "paragraph");

// assert.equal(
//   result[1]?.content,
//   "黑风山是游戏第一回的重要区域。 这里有多个妖怪和 Boss。",
// );

// assert.deepEqual(result[3]?.headingPath, [
//   { level: 2, content: "黑风山" },
//   { level: 3, content: "灵虚子" },
// ]);

// assert.deepEqual(result[5]?.headingPath, [
//   { level: 2, content: "黑风山" },
//   { level: 3, content: "广智" },
// ]);

// console.log("MarkdownParser test passed!");
