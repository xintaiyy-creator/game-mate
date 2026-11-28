import "dotenv/config";
import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";
import { SQLiteRetrievalService } from "./services/sqlite-retrieval.service.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

async function main() {
  const apiKey = process.env.QWEN_API_KEY;
  if (!apiKey) throw new Error("QWEN_API_KEY is missing");

  const query = "普通员工国内出差住宿标准是多少？";

  // 1. 生成查询向量
  const embedding = new QwenEmbeddingService(apiKey, process.env.QWEN_BASE_URL ?? "");
  const queryVector = await embedding.embed(query);

  // 2. 从 SQLite 检索
  const repository = new VectorStoreRepository();
  const retrieval = new SQLiteRetrievalService(repository);

  const chunks = repository.findAll();

  console.log("\n数据库 Chunk 总数：", chunks.length);

  const dimensions = new Map<number, number>();

  for (const chunk of chunks) {
    const dimension = chunk.vector.length;
    dimensions.set(dimension, (dimensions.get(dimension) ?? 0) + 1);

    if (dimension !== queryVector.length) {
      console.log("维度异常 Chunk：", {
        id: chunk.id,
        documentId: chunk.documentId,
        dimension,
      });
    }
  }

  console.log("查询向量维度：", queryVector.length);
  console.log("数据库向量维度统计：", Object.fromEntries(dimensions));

  const results = await retrieval.search({
    query,
    queryVector,
    topK: 3,
  });

  // 3. 输出检索结果
  console.log("\n检索结果数量：", results.length);

  for (const [index, result] of results.entries()) {
    console.log(`\n------ Top ${index + 1} ------`);
    console.log("ID：", result.id);
    console.log("相似度：", result.score);
    console.log("内容：", result.content);
  }
}

main().catch(console.error);
