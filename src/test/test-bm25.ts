import "dotenv/config";
import { Pool } from "pg";

import { PostgresRepository } from "../repositories/postgres.repository.js";
import { BM25RetrievalService } from "../services/retrieval/bm25-retrieval.service.js";

const pool = new Pool();
const postgreRepository = new PostgresRepository(pool);

async function test() {
  try {
    // // 1. 从 PostgreSQL 加载所有 Chunk
    const chunks = await postgreRepository.findAllChunks();
    // console.log("数据库 Chunk 数量：", chunks.length);
    // // 2. 构建 BM25 索引
    const bm25 = new BM25RetrievalService();
    bm25.build(chunks);
    // console.log("BM25 索引构建完成");
    // // 3. 执行检索
    // const results = bm25.search({
    //   query: "灵虚子有哪些攻击方式",
    //   topK: 5,
    // });
    // // 4. 输出结果
    // console.table(
    //   results.map((item) => ({
    //     id: item.id,
    //     documentId: item.documentId,
    //     chunkIndex: item.chunkIndex,
    //     score: item.score,
    //     headingPath: item.metadata?.headingPath,
    //     content: item.content,
    //   })),
    // );
    // const targetDocumentId = "b0725b83-3f52-4ab4-8931-42d0263f8bc0";
    // const chunks =
    //   await postgreRepository.findChunksByDocumentId(targetDocumentId);
    // console.dir(
    //   chunks.map((chunk) => ({
    //     chunkIndex: chunk.chunkIndex,
    //     length: chunk.content.length,
    //     headingPath: chunk.metadata?.headingPath,
    //     content: chunk.content.slice(0, 100),
    //   })),
    //   { depth: null },
    // );
    const results = bm25.search({
      query: "白衣秀士的战斗分为几个阶段",
      topK: 5,
      documentId: "f95660fd-a3a6-410d-be4a-b76b52d162dc",
    });
    console.table(
      results.map((item) => ({
        chunkIndex: item.chunkIndex,
        contentScore: item.contentScore.toFixed(4),
        headingScore: item.headingScore.toFixed(4),
        finalScore: item.finalScore.toFixed(4),
        headingPath: item.metadata.headingPath,
      })),
    );
  } catch (error) {
    console.error("BM25 测试失败：", error);
  } finally {
    await pool.end();
  }
}

await test();
