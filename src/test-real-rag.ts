import "dotenv/config";

import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";
import { InMemoryRetrievalService } from "./services/in-memory-retrieval.service.js";

import { DeepSeekRerankService } from "./services/deepseek-rerank.service.js";

import { DeepSeekLLMService } from "./services/deepseek-llm.service.js";
import { RAGService } from "./services/rag.service.js";

import { KeywordRetrievalService } from "./services/keyword-retrieval.service.js";
import { HybridRetrievalService } from "./services/hybrid-retrieval.service.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

async function main() {
  const qwenApiKey = process.env.QWEN_API_KEY;
  const deepseekApiKey = process.env.DEEPSEEK_API_KEY;

  if (!qwenApiKey) {
    throw new Error("QWEN_API_KEY is missing");
  }

  if (!deepseekApiKey) {
    throw new Error("DEEPSEEK_API_KEY is missing");
  }

  // 1. 真实 Embedding
  const embedding = new QwenEmbeddingService(qwenApiKey, process.env.QWEN_BASE_URL ?? "");

  // 2. 真实向量检索
  const vectorRetrieval = new InMemoryRetrievalService(embedding);
  await vectorRetrieval.initialize();

  const repository = new VectorStoreRepository();

  const keywordRetrieval = new KeywordRetrievalService(repository);

  const retrieval = new HybridRetrievalService(
    vectorRetrieval,
    keywordRetrieval,
  );

  // 3. 暂时保留 Mock Rerank
  const rerank = new DeepSeekRerankService(deepseekApiKey, "deepseek-flash");

  // 4. 使用真实 DeepSeek LLM
  const llm = new DeepSeekLLMService(deepseekApiKey);

  // 5. 组装 RAG
  const rag = new RAGService(embedding, retrieval, rerank, llm);

  // 6. 提问
  // const query = "普通员工住宿超标准怎么办？";
  // const query = "普通员工出差交通补贴标准是多少？";
  // const query = "普通员工国内出差住宿标准是多少？";
  // const query = "T-2026-015 中普通员工住宿标准是多少？";
  const query = "普通员工出差交通补贴标准是多少？";

  console.log("\n用户问题：", query);

  const answer = await rag.answer(query);

  console.log("\n最终答案：");
  console.log(answer);
}

main().catch(console.error);
