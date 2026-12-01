import "dotenv/config";
import express from "express";
import cors from "cors";

import { QwenEmbeddingService } from "./services/embedding/qwen-embedding.service.js";
import { pool } from "./config/postgres.js";
import { PostgresRepository } from "./repositories/postgres.repository.js";
import { HybridRetrievalService } from "./services/retrieval/hybrid-retrieval.service.js";
import { DeepSeekRerankService } from "./services/rerank/deepseek-rerank.service.js";
import { DeepSeekLLMService } from "./services/llm/deepseek-llm.service.js";
import { RAGService } from "./services/rag/rag.service.js";
import { ChatController } from "./controllers/chat.controller.js";
import { BM25RetrievalService } from "./services/retrieval/bm25-retrieval.service.js";

async function bootstrap() {
  // 1. 检查环境变量
  const qwenApiKey = process.env.QWEN_API_KEY;
  const deepseekApiKey = process.env.DEEPSEEK_API_KEY;

  if (!qwenApiKey) {
    throw new Error("QWEN_API_KEY is missing");
  }

  if (!deepseekApiKey) {
    throw new Error("DEEPSEEK_API_KEY is missing");
  }

  // 2. 初始化 Embedding 和检索服务
  const embedding = new QwenEmbeddingService(
    qwenApiKey,
    process.env.QWEN_BASE_URL ?? "",
  );

  const bm25 = new BM25RetrievalService();

  const repository = new PostgresRepository(pool);
  const retrieval = new HybridRetrievalService(embedding, bm25, repository);

  // 3. 初始化 Rerank 和 LLM
  const rerank = new DeepSeekRerankService(deepseekApiKey);
  const llm = new DeepSeekLLMService(deepseekApiKey);

  // 4. 组装 RAGService
  const ragService = new RAGService(retrieval, rerank, llm);

  // 5. 创建 Controller
  const chatController = new ChatController(ragService);

  // 6. 创建 Express 应用
  const app = express();

  app.use(cors());
  app.use(express.json());

  // 健康检查
  app.get("/health", (_req, res) => {
    res.json({
      success: true,
      message: "RAG service is running",
    });
  });

  // 问答接口
  app.post("/api/chat", (req, res) => {
    void chatController.chat(req, res);
  });

  // 7. 启动服务
  const port = Number(process.env.PORT) || 3000;

  app.listen(port, () => {
    console.log(`RAG server is running: http://localhost:${port}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start RAG server:", error);
  process.exit(1);
});
