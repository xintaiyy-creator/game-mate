import "dotenv/config";

import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";
import { InMemoryRetrievalService } from "./services/in-memory-retrieval.service.js";

async function main() {
  const apiKey = process.env.QWEN_API_KEY;

  if (!apiKey) {
    throw new Error("QWEN_API_KEY is missing");
  }

  // 1. 创建 Embedding 服务
  const embedding = new QwenEmbeddingService(apiKey, process.env.QWEN_BASE_URL ?? "");

  // 2. 创建检索服务
  const retrieval = new InMemoryRetrievalService(embedding);

  // 3. 初始化知识库，计算三个 Chunk 的向量
  await retrieval.initialize();

  // 4. 测试4个不同的问题
  const queries = [
    "普通员工国内出差住宿标准为500元/晚。",
    "普通员工国内出差住宿标准是多少？",
    "员工出差住酒店可以报销多少钱？",
    "普通员工出差交通补贴标准是多少？",
  ];

  for (const query of queries) {
    console.log("\n========================");
    console.log("用户问题：", query);

    // 生成用户问题向量
    const queryVector = await embedding.embed(query);

    // 执行向量检索
    const results = await retrieval.search({
      query,
      queryVector,
      topK: 3,
    });

    console.log("\n检索结果：");

    results.forEach((item, index) => {
      console.log(`\n第 ${index + 1} 名`);
      console.log("ID：", item.id);
      console.log("相似度：", item.score.toFixed(4));
      console.log("内容：", item.content);
    });
  }
}

main().catch(console.error);
