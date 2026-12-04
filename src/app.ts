import express from "express";
import cors from "cors";

import { readDeepSeekConfig, readQwenConfig } from "./config/model-api.js";
import { QwenEmbeddingService } from "./services/embedding/qwen-embedding.service.js";
import { pool } from "./config/postgres.js";
import { PostgresRepository } from "./repositories/postgres.repository.js";
import { HybridRetrievalService } from "./services/retrieval/hybrid-retrieval.service.js";
import { BM25RetrievalService } from "./services/retrieval/bm25-retrieval.service.js";

import { DeepSeekRerankService } from "./services/rerank/deepseek-rerank.service.js";
import { DeepSeekLLMService } from "./services/llm/deepseek-llm.service.js";

import { LLMQueryDecompositionService } from "./services/rag/llm-query-decomposition.service.js";
import { LLMEvidenceMatchingService } from "./services/rag/llm-evidence-matching.service.js";
import { EvidenceAggregationServiceImpl } from "./services/rag/evidence-aggregation.service.js";
import { DeepSeekAnswerGenerationService } from "./services/rag/deepseek-answer-generation.service.js";
import { MultiQueryRAGServiceImpl } from "./services/rag/multi-query-rag.service.js";

import { ChatController } from "./controllers/chat.controller.js";

async function bootstrap() {
  // 1. 检查环境变量
  const qwen = readQwenConfig();
  const deepSeek = readDeepSeekConfig();

  // 2. 初始化 Embedding 和检索服务
  const embedding = new QwenEmbeddingService(qwen.apiKey, qwen.baseURL);
  const bm25 = new BM25RetrievalService();
  bm25.build(await new PostgresRepository(pool).findAllChunks());

  const repository = new PostgresRepository(pool);
  const retrieval = new HybridRetrievalService(embedding, bm25, repository);

  // 3. 初始化 DeepSeek 基础服务
  const rerank = new DeepSeekRerankService(
    deepSeek.apiKey,
    undefined,
    deepSeek.baseURL,
  );

  const llm = new DeepSeekLLMService(
    deepSeek.apiKey,
    undefined,
    deepSeek.baseURL,
  );

  // 4. 初始化问题拆解、证据匹配和答案生成
  const decomposer = new LLMQueryDecompositionService(llm);
  const evidenceMatching = new LLMEvidenceMatchingService(llm);
  const evidenceAggregation = new EvidenceAggregationServiceImpl();
  const answerGeneration = new DeepSeekAnswerGenerationService(llm);

  // 5. 组装 MultiQuery RAG
  const ragService = new MultiQueryRAGServiceImpl(
    decomposer,
    retrieval,
    rerank,
    evidenceMatching,
    evidenceAggregation,
    answerGeneration,
  );

  // 6. 创建 Controller
  const chatController = new ChatController(ragService);

  // 7. 创建 Express 应用
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      success: true,
      message: "RAG service is running",
    });
  });

  app.post("/api/chat", (req, res) => {
    void chatController.chat(req, res);
  });

  // 8. 启动服务
  const port = Number(process.env.PORT) || 3000;

  app.listen(port, () => {
    console.log(`RAG server is running: http://localhost:${port}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start RAG server:", error);
  process.exit(1);
});
