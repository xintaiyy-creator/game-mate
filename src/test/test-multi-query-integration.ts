import { readDeepSeekConfig, readQwenConfig } from "../config/model-api.js";

import { PostgresRepository } from "../repositories/postgres.repository.js";

import { QwenEmbeddingService } from "../services/embedding/qwen-embedding.service.js";

import { BM25RetrievalService } from "../services/retrieval/bm25-retrieval.service.js";

import { HybridRetrievalService } from "../services/retrieval/hybrid-retrieval.service.js";

import { DeepSeekRerankService } from "../services/rerank/deepseek-rerank.service.js";

import { LLMEvidenceMatchingService } from "../services/rag/llm-evidence-matching.service.js";

import { DeepSeekLLMService } from "../services/llm/deepseek-llm.service.js";

import { LLMQueryDecompositionService } from "../services/rag/llm-query-decomposition.service.js";

import { MultiQueryRAGServiceImpl } from "../services/rag/multi-query-rag.service.js";

import { EvidenceAggregationServiceImpl } from "../services/rag/evidence-aggregation.service.js";

import { DeepSeekAnswerGenerationService } from "../services/rag/deepseek-answer-generation.service.js";

import { Pool } from "pg";

const pool = new Pool();

async function main() {
  const qwen = readQwenConfig();
  const deepSeek = readDeepSeekConfig();

  try {
    // 1. 初始化数据库
    const repository = new PostgresRepository(pool);

    // 2. 初始化 Embedding
    const embedding = new QwenEmbeddingService(qwen.apiKey, qwen.baseURL);

    // 4. 初始化 BM25
    const bm25 = new BM25RetrievalService();

    const chunks = await repository.findAllChunks();

    console.log("数据库 Chunk 数量：", chunks.length);

    bm25.build(chunks);

    // 5. 初始化 Hybrid Retrieval
    const retrieval = new HybridRetrievalService(embedding, bm25, repository);

    // 6. 初始化 Rerank
    const rerank = new DeepSeekRerankService(
      deepSeek.apiKey,
      undefined,
      deepSeek.baseURL,
    );

    // 7. 初始化 Query Decomposition
    const llm = new DeepSeekLLMService(
      deepSeek.apiKey,
      undefined,
      deepSeek.baseURL,
    );
    const decomposer = new LLMQueryDecompositionService(llm);

    // 8. 初始化 Evidence Matching
    const evidenceMatching = new LLMEvidenceMatchingService(llm);

    const evidenceAggregation = new EvidenceAggregationServiceImpl();

    const answerGeneration = new DeepSeekAnswerGenerationService(llm);

    // 9. 初始化 MultiQuery RAG
    const rag = new MultiQueryRAGServiceImpl(
      decomposer,
      retrieval,
      rerank,
      evidenceMatching,
      evidenceAggregation,
      answerGeneration,
    );

    // 10. 测试问题
    const testCases = [
      {
        name: "无答案问题",
        query: "灵虚子的血量是多少？",
      },
      {
        name: "简单问题：单一问题",
        query: "灵虚子有哪些攻击方式？",
      },
      {
        name: "复杂问题：部分有答案",
        query: "灵虚子的血量、攻击方式和所在位置分别是什么？",
      },
    ];

    for (const [index, testCase] of testCases.entries()) {
      console.log("\n" + "=".repeat(80));
      console.log(`测试 ${index + 1}/${testCases.length}`);
      console.log("测试名称：", testCase.name);
      console.log("原始问题：", testCase.query);
      console.log("=".repeat(80));

      const startTime = Date.now();

      const results = await rag.answer(testCase.query);

      console.log("\n子问题证据匹配结果：");

      console.dir(results, {
        depth: null,
        colors: true,
      });

      console.log("\n测试耗时：", Date.now() - startTime, "ms");
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\n集成测试失败：", error);
  process.exitCode = 1;
});
