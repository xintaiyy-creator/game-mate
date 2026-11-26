import { db } from "./config/database.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

const repository = new VectorStoreRepository();

const documentId = `transaction-success-${Date.now()}`;

repository.saveDocumentWithChunks(
  {
    id: documentId,
    filename: "事务成功测试.txt",
    createdAt: new Date().toISOString(),
  },
  [
    {
      id: `${documentId}-chunk-001`,
      documentId,
      content: "普通员工国内出差住宿标准为500元/晚。",
      vector: [0.1, 0.2, 0.3],
    },
    {
      id: `${documentId}-chunk-002`,
      documentId,
      content: "住宿超标准必须提前向直属领导申请。",
      vector: [0.4, 0.5, 0.6],
    },
  ]
);

const chunks = repository.findAll().filter(
  chunk => chunk.documentId === documentId
);

const document = db.prepare(
  "SELECT id, filename FROM documents WHERE id = ?"
).get(documentId);

console.log("成功提交后的 Document：", document);
console.log("成功提交后的 Chunk 数量：", chunks.length);