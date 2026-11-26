
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";
import { GeminiEmbeddingService } from "./services/embedding.service.js";
import { SQLiteRetrievalService } from "./services/sqlite-retrieval.service.js";
import { KeywordRetrievalService } from "./services/keyword-retrieval.service.js";
import { HybridRetrievalService } from "./services/hybrid-retrieval.service.js";

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is missing");

  const repository = new VectorStoreRepository();
  const embedding = new GeminiEmbeddingService(apiKey);

  const vectorRetrieval = new SQLiteRetrievalService(repository);
  const keywordRetrieval = new KeywordRetrievalService(repository);

  const hybridRetrieval = new HybridRetrievalService(
    vectorRetrieval,
    keywordRetrieval,
  );

  const query = "普通员工国内出差住宿标准是多少？";
  const queryVector = await embedding.embed(query, "RETRIEVAL_QUERY");

  const results = await hybridRetrieval.search({
    query,
    queryVector,
    topK: 3,
  });

  console.log("\nRRF 混合检索结果数量：", results.length);

  for (const [index, result] of results.entries()) {
    console.log(`\n------ Top ${index + 1} ------`);
    console.log("ID：", result.id);
    console.log("RRF 分数：", result.score);
    console.log("融合排名信息：", result.metadata);
    console.log("内容：", result.content);
  }
}

main().catch(console.error);
