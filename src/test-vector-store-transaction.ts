import { VectorStoreRepository } from "./repositories/vector-store.repository.js";
import { db } from "./config/database.js";

const repository = new VectorStoreRepository();

const documentId = `transaction-test-${Date.now()}`;

try {
  repository.saveDocumentWithChunks(
    {
      id: documentId,
      filename: "事务测试.txt",
      createdAt: new Date().toISOString(),
    },
    [
      {
        id: `${documentId}-chunk-001`,
        documentId,
        content: "第一条测试数据",
        vector: [0.1, 0.2, 0.3],
      },
      {
        // 故意使用重复 ID，触发主键冲突
        id: `${documentId}-chunk-001`,
        documentId,
        content: "第二条测试数据",
        vector: [0.4, 0.5, 0.6],
      },
    ]
  );
} catch (error) {
  console.log("捕获到预期的写入异常：", error);
}

const chunks = repository.findAll().filter(
  chunk => chunk.documentId === documentId
);

console.log("事务测试后的 Chunk 数量：", chunks.length);

const document = db.prepare(
  "SELECT id FROM documents WHERE id = ?"
).get(documentId);

console.log("事务测试后的 Document：", document);