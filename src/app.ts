import "dotenv/config";
import express from "express";
import cors from "cors";

import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";
import { SQLiteRetrievalService } from "./services/sqlite-retrieval.service.js";
import { KeywordRetrievalService } from "./services/keyword-retrieval.service.js";
import { HybridRetrievalService } from "./services/hybrid-retrieval.service.js";
import { DeepSeekRerankService } from "./services/deepseek-rerank.service.js";
import { DeepSeekLLMService } from "./services/deepseek-llm.service.js";
import { RAGService } from "./services/rag.service.js";
import { ChatController } from "./controllers/chat.controller.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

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
  const embedding = new QwenEmbeddingService(qwenApiKey, process.env.QWEN_BASE_URL ?? "");

  // 创建共享的数据存储层
  const repository = new VectorStoreRepository();

  // 向量检索和关键词检索共用 SQLite 数据
  const vectorRetrieval = new SQLiteRetrievalService(repository);
  const keywordRetrieval = new KeywordRetrievalService(repository);

  // 混合检索
  const retrieval = new HybridRetrievalService(
    vectorRetrieval,
    keywordRetrieval,
  );

  // 3. 初始化 Rerank 和 LLM
  const rerank = new DeepSeekRerankService(deepseekApiKey);
  const llm = new DeepSeekLLMService(deepseekApiKey);

  // 4. 组装 RAGService
  const ragService = new RAGService(embedding, retrieval, rerank, llm);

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
