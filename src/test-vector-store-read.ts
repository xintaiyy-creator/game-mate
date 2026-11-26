import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

const repository = new VectorStoreRepository();

const documentId = "test-doc-1794456366792";

const chunks = repository.findAll().filter(
  chunk => chunk.documentId === documentId
);

console.log("跨进程读取结果：", chunks);
console.log("读取到的 Chunk 数量：", chunks.length);