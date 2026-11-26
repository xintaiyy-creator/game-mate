
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";
import { KeywordRetrievalService } from "./services/keyword-retrieval.service.js";

async function main() {
  const repository = new VectorStoreRepository();
  const retrieval = new KeywordRetrievalService(repository);

  const query = "普通员工国内出差住宿标准是多少？";

  const results = await retrieval.search({
    query,
    topK: 3,
  });

  console.log("\n关键词检索结果数量：", results.length);

  for (const [index, result] of results.entries()) {
    console.log(`\n------ Top ${index + 1} ------`);
    console.log("ID：", result.id);
    console.log("关键词匹配分数：", result.score);
    console.log("内容：", result.content);
  }
}

main().catch(console.error);
