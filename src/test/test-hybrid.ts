import "dotenv/config";
import { HybridRetrievalService } from "../services/retrieval/hybrid-retrieval.service.js";
import { QwenEmbeddingService } from "../services/embedding/qwen-embedding.service.js";
import { PostgresRepository } from "../repositories/postgres.repository.js";
import { Pool } from "pg";
import { BM25RetrievalService } from "../services/retrieval/bm25-retrieval.service.js";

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
const bm25 = new BM25RetrievalService();
const chunks = await postgreRepository.findAllChunks();
bm25.build(chunks);

const hybrid = new HybridRetrievalService(embedding, bm25, postgreRepository);

let count = 0;

const questions = [
  "灵虚子有哪些攻击方式？",
  "灵虚子位于哪里？",
  "广智使用什么属性的武器？",
  "白衣秀士的战斗分为几个阶段？",
];

for (const query of questions) {
  const results = await hybrid.search({
    query,
    topK: 5,
    documentId: "f95660fd-a3a6-410d-be4a-b76b52d162dc",
  });

  console.log(`问题：${query}`);

  console.table(
    results.map((item, index) => ({
      rank: index + 1,
      chunkIndex: item.chunkIndex,
      vectorRank: item.vectorRank ?? "-",
      keywordRank: item.keywordRank ?? "-",
      rrfScore: item.rrfScore.toFixed(6),
      headingPath: item.metadata.headingPath,
      content: item.content.slice(0, 60),
    })),
  );
}
