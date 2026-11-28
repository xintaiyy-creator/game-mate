import { MarkdownParser } from "./services/parsers/markdown-parser.js";
import { SemanticChunker } from "./services/semantic-chunker.service.js";
import { PostgresRepository } from "./repositories/postgres.repository.js";
import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";
import { pool } from "./config/postgres.js";
import { IngestionService } from "./services/ingestion.service.js";

const qwenService = new QwenEmbeddingService(
  process.env.QWEN_API_KEY ?? "",
  process.env.QWEN_BASE_URL ?? "",
);

const repository = new PostgresRepository(pool);

// const ingestionService = new IngestionService(
//   new MarkdownParser(),
//   new SemanticChunker(),
//   qwenService,
//   repository,
//   pool,
// );

// const content = `# 黑神话：悟空——黑风山基础攻略测试资料

// ## 1. 黑风山区域介绍

// 黑风山是游戏前期的重要探索区域，包含多个不同的探索地点和战斗区域。玩家需要沿着山路探索，寻找土地庙、宝箱和隐藏路线，并逐步挑战区域内的敌人和头目。

// ## 2. 灵虚子

// 灵虚子是黑风山区域中的重要头目，位于观音禅院。

// 灵虚子具有近距离攻击能力，战斗中会使用爪击、扑击等动作。玩家需要观察敌人的动作前摇，在攻击结束后寻找反击机会。不要连续贪刀，适当利用闪避拉开距离。

// ## 3. 广智

// 广智是玩家在黑风山探索过程中可能遇到的头目之一，使用火属性武器进行攻击，攻击范围较大。

// 战斗时需要注意其连续攻击和突进动作。玩家可以通过闪避避开攻击，再利用敌人攻击后的间隙进行反击。击败广智后可以获得其变身能力。

// ## 4. 白衣秀士

// 白衣秀士是黑风山区域的重要头目，位于白雾泽。

// 白衣秀士的战斗分为两个阶段。第一阶段主要使用长枪进行近距离和中距离攻击，第二阶段会展现不同的攻击方式，攻击节奏和范围也会发生变化。

// 建议玩家在第一阶段熟悉其攻击动作，保留足够的生命值和资源应对第二阶段。

// ## 5. 棍法与战斗机制

// 游戏中的棍法是主要战斗方式之一。玩家可以通过普通攻击积累棍势，并在合适的时机释放蓄力攻击。

// 闪避是战斗中非常重要的操作。面对敌人的攻击时，及时闪避可以避免受到伤害。闪避后不要盲目连续攻击，应当根据敌人的动作判断反击时机。

// ## 6. 土地庙

// 土地庙是游戏中的重要功能设施。玩家可以在土地庙进行休整，并使用传送功能前往已经解锁的地点。

// 在挑战强敌之前，建议先寻找附近的土地庙，以便在战斗失败后快速返回。

// ## 7. 探索建议

// 探索黑风山时，建议优先寻找土地庙，熟悉地图结构，再逐步挑战区域内的头目。

// 面对不同头目时，不应使用完全相同的战斗策略。玩家需要观察敌人的攻击动作、攻击范围和攻击间隔，再选择闪避和反击时机。`;

// const document = await ingestionService.ingestDocument({
//   name: "黑神话：悟空-黑风山测试攻略",
//   content: content,
// });

// console.log("Document ingested:", document);

// 1. 准备查询问题
const question = "如何积累棍势？";

// 2. 生成查询向量
const queryVector = await qwenService.embed(question);

// 3. 调用 PostgreSQL 向量检索
const results = await repository.searchSimilarChunks({
  queryVector,
  topK: 2,
  documentId: "b0725b83-3f52-4ab4-8931-42d0263f8bc0",
});

// 4. 打印检索结果
console.log(
  results.map((item) => ({
    content: item.content,
    distance: item.distance,
  })),
);
