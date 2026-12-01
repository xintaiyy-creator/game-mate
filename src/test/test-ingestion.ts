import "dotenv/config";
import { IngestionService } from "../services/ingestion/ingestion.service.js";
import { MarkdownParser } from "../services/ingestion/markdown-parser.js";
import { SemanticChunker } from "../services/ingestion/semantic-chunker.service.js";
import { QwenEmbeddingService } from "../services/embedding/qwen-embedding.service.js";
import { PostgresRepository } from "../repositories/postgres.repository.js";
import { Pool } from "pg";
import type { EmbeddingService } from "../interfaces/embedding.interface.js";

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

async function addDoc() {
  const ingestion = new IngestionService(
    parser,
    semanticChunker,
    embedding,
    postgreRepository,
    pool,
  );

  const markdown = `
# 黑神话：悟空——黑风山基础攻略测试资料

## 1. 黑风山区域介绍

黑风山是游戏前期的重要探索区域，包含多个不同的探索地点和战斗区域。玩家需要沿着山路探索，寻找土地庙、宝箱和隐藏路线，并逐步挑战区域内的敌人和头目。

探索黑风山时，需要注意地图中的岔路和隐藏区域。建议沿着主要路线逐步探索，同时留意周围环境，避免遗漏重要地点。

## 2. 灵虚子

灵虚子是黑风山区域中的重要头目，位于观音禅院。

灵虚子具有近距离攻击能力，战斗中会使用爪击、扑击等动作。玩家需要观察敌人的动作前摇，在攻击结束后寻找反击机会。不要连续贪刀，适当利用闪避拉开距离。

### 灵虚子的攻击方式

- 爪击：利用爪子进行近距离攻击。
- 扑击：向玩家快速扑击。
- 撕咬：使用近距离撕咬动作攻击玩家。

### 灵虚子的战斗技巧

面对灵虚子时，建议保持适当距离，观察其攻击动作。

当灵虚子完成一轮攻击后，可以利用攻击间隙进行反击。不要连续贪刀，优先保证自身安全。

## 3. 广智

广智是玩家在黑风山探索过程中可能遇到的头目之一，使用火属性武器进行攻击，攻击范围较大。

### 广智的攻击方式

- 火焰攻击：使用火属性武器发动攻击。
- 冲刺攻击：快速向玩家移动并发动攻击。

### 广智的战斗技巧

战斗时需要注意其连续攻击和突进动作。

玩家可以通过闪避避开攻击，再利用敌人攻击后的间隙进行反击。面对火属性攻击时，需要注意自身血量和闪避时机。

击败广智后可以获得其变身能力。

## 4. 白衣秀士

白衣秀士是黑风山区域的重要头目，位于白雾泽。

白衣秀士的战斗分为两个阶段。

第一阶段主要使用长枪进行近距离和中距离攻击，第二阶段会展现不同的攻击方式，攻击节奏和范围也会发生变化。

### 白衣秀士的战斗技巧

建议玩家在第一阶段熟悉其攻击动作，保留足够的生命值和资源应对第二阶段。

面对不同阶段的攻击，需要观察攻击范围和动作变化，寻找合适的闪避和反击机会。

## 5. 棍法与战斗机制

游戏中的棍法是主要战斗方式之一。玩家可以通过普通攻击积累棍势，并在合适的时机释放蓄力攻击。

闪避是战斗中非常重要的操作。面对敌人的攻击时，及时闪避可以避免受到伤害。

闪避后不要盲目连续攻击，应当根据敌人的动作判断反击时机。

## 6. 土地庙

土地庙是游戏中的重要功能设施。

玩家可以在土地庙进行休整，并使用传送功能前往已经解锁的地点。

在挑战强敌之前，建议先寻找附近的土地庙，以便在战斗失败后快速返回。

## 7. 探索建议

探索黑风山时，建议优先寻找土地庙，熟悉地图结构，再逐步挑战区域内的头目。

面对不同头目时，不应使用完全相同的战斗策略。

玩家需要观察敌人的攻击动作、攻击范围和攻击间隔，再选择闪避和反击时机。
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
    name: "黑神话：悟空-黑风山-SemanticChunker重建测试版",
    content: markdown,
  });

  console.log("新 Document：", result);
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
    await addDoc();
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
