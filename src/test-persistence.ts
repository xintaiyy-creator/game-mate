import type { Database as DatabaseType } from "better-sqlite3";

import { db, createDatabase } from "./config/database.js";

import { Chunker } from "./services/chunker.service.js";
import type { EmbeddingService } from "./services/embedding.service.js";

import { IngestionService } from "./services/ingestion.service.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

// 使用 Mock Embedding，避免调用真实 API
const fakeEmbedding: EmbeddingService = {
  async embed(text) {
    const vector = new Array(768).fill(0);
    vector[0] = text.length / 100;
    vector[1] = 1;
    return vector;
  },
};

const chunker = new Chunker(100, 20);

// 第一次使用原有数据库连接
const repository1 = new VectorStoreRepository(db);

const ingestion = new IngestionService(chunker, fakeEmbedding, repository1);

async function main() {
  let documentId: string | undefined;

  // 当前正在使用的数据库连接
  let activeDb: DatabaseType | undefined = db;

  try {
    // 1. 创建测试文档
    const result = await ingestion.ingest({
      filename: "persistence-test.txt",
      content: "这是用于测试 SQLite 持久化的内容。".repeat(12),
    });

    documentId = result.documentId;

    console.log("测试文档入库结果：", result);

    // 2. 保存关闭连接前的数据快照
    const beforeDocument = repository1.findDocumentById(documentId);

    if (!beforeDocument) {
      throw new Error("测试文档不存在");
    }

    const beforeChunks = repository1
      .findAll()
      .filter((chunk) => chunk.documentId === documentId)
      .map((chunk) => ({
        ...chunk,
        vector: [...chunk.vector],
        metadata: chunk.metadata ? { ...chunk.metadata } : undefined,
      }));

    const documentSnapshot = { ...beforeDocument };

    console.log("关闭前 Chunk 数量：", beforeChunks.length);

    // 3. 关闭第一次数据库连接
    db.close();
    activeDb = undefined;

    console.log("原数据库连接已关闭");

    // 4. 重新打开同一个数据库文件
    const db2 = createDatabase();
    activeDb = db2;

    console.log("新数据库连接已建立");

    // 5. 使用新连接创建 Repository
    const repository2 = new VectorStoreRepository(db2);

    // 6. 重新查询数据
    const afterDocument = repository2.findDocumentById(documentId);

    const afterChunks = repository2
      .findAll()
      .filter((chunk) => chunk.documentId === documentId);

    console.log("重新读取的 Document：", afterDocument);
    console.log("重新读取的 Chunk 数量：", afterChunks.length);

    // 7. 比较 Document
    const documentUnchanged =
      !!afterDocument &&
      documentSnapshot.id === afterDocument.id &&
      documentSnapshot.filename === afterDocument.filename &&
      documentSnapshot.createdAt === afterDocument.createdAt;

    console.log("Document 是否保持不变：", documentUnchanged);

    // 8. 比较 Chunk 和向量
    const chunksUnchanged =
      beforeChunks.length === afterChunks.length &&
      beforeChunks.every((beforeChunk) => {
        const afterChunk = afterChunks.find(
          (chunk) => chunk.id === beforeChunk.id,
        );

        return (
          !!afterChunk &&
          beforeChunk.documentId === afterChunk.documentId &&
          beforeChunk.content === afterChunk.content &&
          beforeChunk.vector.length === afterChunk.vector.length &&
          beforeChunk.vector.every(
            (value, index) => value === afterChunk.vector[index],
          )
        );
      });

    console.log("Chunk 和向量是否保持不变：", chunksUnchanged);

    if (!documentUnchanged || !chunksUnchanged) {
      throw new Error("SQLite 持久化测试失败");
    }

    console.log("SQLite 持久化测试通过！");
  } catch (error) {
    console.error("持久化测试失败：", error);
    throw error;
  } finally {
    // 9. 清理测试数据并关闭当前连接
    if (activeDb?.open) {
      if (documentId) {
        const cleanupRepository = new VectorStoreRepository(activeDb);
        cleanupRepository.deleteDocumentById(documentId);
        console.log("测试文档及关联 Chunk 已清理");
      }

      activeDb.close();
      console.log("数据库连接已关闭");
    }
  }
}

main().catch((error) => {
  console.error("测试程序异常：", error);
  process.exitCode = 1;
});
