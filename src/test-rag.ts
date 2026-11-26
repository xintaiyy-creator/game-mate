import { RAGService } from "./services/rag.service.js";

import {
  MockEmbeddingService,
  MockRetrievalService,
  MockRerankService,
  MockLLMService
} from "./services/mock-services.js";

// 1. 创建具体的服务实例
const embedding = new MockEmbeddingService();
const retrieval = new MockRetrievalService();
const rerank = new MockRerankService();
const llm = new MockLLMService();

// 2. 通过依赖注入组装 RAGService
const rag = new RAGService(
  embedding,
  retrieval,
  rerank,
  llm
);

// 3. 执行一次 RAG 问答
async function main() {
  const query = "普通员工住宿超标准怎么办？";

  console.log("========== RAG 开始 ==========");
  console.log("用户问题：", query);

  const answer = await rag.answer(query);

  console.log("\n========== RAG 结果 ==========");
  console.log("最终答案：", answer);
}

main().catch(error => {
  console.error("RAG 执行失败：", error);
});
