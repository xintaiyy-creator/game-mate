import "dotenv/config";

import { Pool } from "pg";

import { PostgresRepository } from "../repositories/postgres.repository.js";
import { PostgresRetrievalService } from "../services/retrieval/postgres-retrieval.service.js";
import { BM25RetrievalService } from "../services/retrieval/bm25-retrieval.service.js";
import { HybridRetrievalService } from "../services/retrieval/hybrid-retrieval.service.js";
import { QwenEmbeddingService } from "../services/embedding/qwen-embedding.service.js";
import { DeepSeekRerankService } from "../services/rerank/deepseek-rerank.service.js";
import { DeepSeekLLMService } from "../services/llm/deepseek-llm.service.js";
import { RAGService } from "../services/rag/rag.service.js";

// 1. 检查环境变量
const qwenApiKey = process.env.QWEN_API_KEY;
const qwenBaseURL = process.env.QWEN_BASE_URL;
const deepseekApiKey = process.env.DEEPSEEK_API_KEY;

if (!qwenApiKey || !qwenBaseURL || !deepseekApiKey) {
  throw new Error("Embedding 或 DeepSeek API 配置缺失");
}

// 2. 初始化基础服务
const pool = new Pool();

const repository = new PostgresRepository(pool);

const embedding = new QwenEmbeddingService(qwenApiKey, qwenBaseURL);

// 3. 初始化检索服务
// const vectorRetrieval = new PostgresRetrievalService(repository);

const bm25 = new BM25RetrievalService();

// 从整个知识库构建 BM25 索引
const chunks = await repository.findAllChunks();

console.log(`数据库 Chunk 数量：${chunks.length}`);

bm25.build(chunks);

console.log("BM25 索引构建完成");

// 4. 初始化 Hybrid Retrieval
const hybridRetrieval = new HybridRetrievalService(embedding, bm25, repository);

// 5. 初始化 Rerank 和 LLM
const rerank = new DeepSeekRerankService(deepseekApiKey);

const llm = new DeepSeekLLMService(deepseekApiKey);

// 6. 初始化 RAG
const rag = new RAGService(hybridRetrieval, rerank, llm);

// 7. 测试问题
const questions = [
  // "灵虚子有哪些攻击方式？",
  // "灵虚子位于哪里？",
  // "广智使用什么属性的武器？",
  // "白衣秀士的战斗分为几个阶段？",
  // // 无答案测试
  // "灵虚子的血量是多少？",
  "灵虚子的血量和攻击方式分别是什么？",
  "灵虚子的攻击方式和所在位置分别是什么？",
  "灵虚子的血量和广智使用什么武器？",
  "灵虚子的血量是多少？",
];

// 8. 执行测试
async function main() {
  try {
    for (const [index, question] of questions.entries()) {
      console.log("\n");
      console.log("=".repeat(80));
      console.log(`测试 ${index + 1}/${questions.length}`);
      console.log(`问题：${question}`);
      console.log("=".repeat(80));

      const startTime = Date.now();

      try {
        const answer = await rag.answer(question);

        const elapsed = Date.now() - startTime;

        console.log("\n[RAG] 最终答案：");
        console.log(answer);

        console.log(`\n[RAG] 总耗时：${elapsed} ms`);
      } catch (error) {
        console.error(`问题 ${index + 1} 测试失败：`, error);
      }
    }
  } finally {
    await pool.end();
  }
}

await main();
