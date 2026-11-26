import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

const repository = new VectorStoreRepository();

const testDocumentIds = [
  "test-doc-1794456366792",
  "transaction-success-1794457125344",
  "replace-test-1794457549678",
];

for (const documentId of testDocumentIds) {
  repository.deleteDocumentById(documentId);
  console.log("已删除测试文档：", documentId);
}

const remainingChunks = repository.findAll();

console.log("\n剩余 Chunk 数量：", remainingChunks.length);
console.log("剩余向量维度：", [
  ...new Set(remainingChunks.map((chunk) => chunk.vector.length)),
]);
