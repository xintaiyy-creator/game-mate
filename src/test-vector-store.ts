import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

const repository = new VectorStoreRepository();

async function main() {
  const documentId = `test-doc-${Date.now()}`;

  // 1. 保存文档
  repository.saveDocument({
    id: documentId,
    filename: "测试差旅制度.txt",
    createdAt: new Date().toISOString(),
  });

  // 2. 保存两个 Chunk
  repository.save({
    id: `${documentId}-chunk-001`,
    documentId,
    content: "普通员工国内出差住宿标准为500元/晚。",
    vector: [0.1, 0.2, 0.3],
  });

  repository.save({
    id: `${documentId}-chunk-002`,
    documentId,
    content: "住宿超标准必须提前向直属领导申请。",
    vector: [0.4, 0.5, 0.6],
  });

  // 3. 从数据库读取
  const chunks = repository.findAll();

  const testChunks = chunks.filter(
    chunk => chunk.documentId === documentId
  );

  console.log("读取到的测试 Chunk 数量：", testChunks.length);
  console.log("读取结果：", testChunks);
}

main();