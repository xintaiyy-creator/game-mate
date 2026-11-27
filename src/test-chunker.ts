import { MarkdownParser } from "./services/parsers/markdown-parser.js";
import { SemanticChunker } from "./services/semantic-chunker.service.js";

const parser = new MarkdownParser();
const markdown = `### 灵虚子
 灵虚子位于观音禅院。
 - 爪击
 - 扑击
 灵虚子攻击结束后会出现硬直。
### 广智
 广智使用火属性武器。`;

const result = parser.parse(markdown);
console.dir(result, { depth: null });

const sc = new SemanticChunker();
console.dir(sc.split(result), { depth: null });
