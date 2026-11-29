import "dotenv/config";
import { IngestionService } from "./services/ingestion.service.js";
import { MarkdownParser } from "./services/parsers/markdown-parser.js";
import { SemanticChunker } from "./services/semantic-chunker.service.js";
import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";
import { PostgresRepository } from "./repositories/postgres.repository.js";
import { Pool } from "pg";
import type { EmbeddingService } from "./services/embedding.service.js";

const parser = new MarkdownParser();
const semanticChunker = new SemanticChunker();
const apiKey = process.env.QWEN_API_KEY;
const baseURL = process.env.QWEN_BASE_URL;

if (!apiKey) {
  throw new Error("QWEN_API_KEY 未配置，请检查 .env 文件");
}

if (!baseURL) {
  throw new Error("QWEN_BASE_URL 未配置，请检查 .env 文件");
}

const embedding = new QwenEmbeddingService(apiKey, baseURL);
const pool = new Pool();
const postgreRepository = new PostgresRepository(pool);

let count = 0;

const failEmbedding: EmbeddingService = {
  async embed(text) {
    count++;
    console.log(`[FailEmbedding] 第 ${count} 次调用`);
    if (count === 3) {
      throw new Error("Simulated Embedding API failure");
    }

    return embedding.embed(text);
  },
};
async function test() {
  const ingestion = new IngestionService(
    parser,
    semanticChunker,
    failEmbedding,
    postgreRepository,
    pool,
  );

  const markdown = `
# 黑神话：悟空

## 黑风山

黑风山是游戏第一回的重要区域，包含多个探索地点和头目。

### 灵虚子

灵虚子位于观音禅院，是黑风山的重要 Boss。

攻击方式：
- 爪击
- 扑击
- 撕咬

战斗技巧：
1. 观察攻击前摇
2. 闪避攻击
3. 抓住攻击结束后的硬直反击

### 广智

广智使用火属性武器。

攻击方式：
- 火焰攻击
- 冲刺攻击

战斗技巧：
1. 注意火属性伤害
2. 保持适当距离
`;

  const blocks = parser.parse(markdown);
  const chunks = semanticChunker.split(blocks);

  console.table(
    chunks.map((chunk) => ({
      chunkIndex: chunk.chunkIndex,
      length: chunk.content.length,
      headingPath: chunk.headingPath.map((item) => item.content).join(" > "),
      content: chunk.content.slice(0, 50),
    })),
  );

  const result = await ingestion.ingestDocument({
    name: "SemanticChunker端到端测试",
    content: markdown,
  });

  return result;
}

async function testRetrieval() {
  const questions = [
    "灵虚子位于哪里？",
    "灵虚子有哪些攻击方式？",
    "广智使用什么属性的武器？",
  ];

  for (const question of questions) {
    const queryVector = await embedding.embed(question);

    const results = await postgreRepository.searchSimilarChunks({
      queryVector,
      topK: 3,
      documentId: "be880f4a-644c-4041-8855-cc2fb4c5434b",
    });

    console.log(`\n问题：${question}`);

    console.table(
      results.map((item, index) => ({
        rank: index + 1,
        content: item.content.slice(0, 60),
        distance: item.distance,
        headingPath: JSON.stringify(item.metadata?.headingPath),
      })),
    );
  }
}

async function update() {
  const ingestion = new IngestionService(
    parser,
    semanticChunker,
    embedding,
    postgreRepository,
    pool,
  );

  const markdown = `
### 灵虚子

灵虚子位于观音禅院，是黑风山的重要 Boss。

灵虚子还具有强力的扑击攻击。

攻击方式：
- 爪击
- 扑击
- 撕咬
- 冲撞
`;

  const failureTestMarkdown = `
## 灵虚子

${"灵虚子的第一段攻击介绍。".repeat(40)}

## 广智

${"广智的武器和攻击介绍。".repeat(40)}

## 黑熊精

${"黑熊精的战斗技巧介绍。".repeat(40)}
`;

  const blocks = parser.parse(failureTestMarkdown);
  const chunks = semanticChunker.split(blocks);

  console.log("测试 Chunk 数量：", chunks.length);

  console.table(
    chunks.map((chunk) => ({
      chunkIndex: chunk.chunkIndex,
      length: chunk.content.length,
      headingPath: chunk.headingPath.map((item) => item.content).join(" > "),
      content: chunk.content.slice(0, 50),
    })),
  );

  try {
    await ingestion.updateDocument({
      documentId: "be880f4a-644c-4041-8855-cc2fb4c5434b",
      name: "数据库事务回滚测试",
      content: failureTestMarkdown,
    });
  } catch (error) {
    console.error("预期中的数据库异常：", error);
  }
}

async function deleteDoc() {
  const ingestion = new IngestionService(
    parser,
    semanticChunker,
    embedding,
    postgreRepository,
    pool,
  );

  try {
    await ingestion.deleteDocument("be880f4a-644c-4041-8855-cc2fb4c5434b");
  } catch (error) {
    console.error("删除异常：", error);
  }
}

async function main() {
  try {
    // const result = await test();
    // console.log("入库结果：", result);

    // await testRetrieval();

    // await update();
    await deleteDoc();
  } catch (error) {
    console.error(error);
  } finally {
    await pool.end();
  }
}

main();
