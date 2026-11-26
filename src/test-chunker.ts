import { MarkdownParser } from "./services/parsers/markdown-parser.js";

const parser = new MarkdownParser();
const markdown = `## 灵虚子
灵虚子位于观音禅院。
### 广智
广智使用火属性武器。`;

const result = parser.parse(markdown);
console.dir(result, { depth: null });
