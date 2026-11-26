import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

const repository = new VectorStoreRepository();
const documentId = `replace-test-${Date.now()}`;

const oldDocument = {
  id: documentId,
  filename: "差旅制度-v1.txt",
  createdAt: new Date().toISOString(),
};

const newDocument = {
  id: documentId,
  filename: "差旅制度-v2.txt",
  createdAt: new Date().toISOString(),
};

// 第一次：保存旧版本（2 个 Chunk）
repository.saveDocumentWithChunks(oldDocument, [
  {
    id: `${documentId}-chunk-001`,
    documentId,
    content: "旧版本：普通员工住宿标准为500元。",
    vector: [0.1, 0.2, 0.3],
  },
  {
    id: `${documentId}-chunk-002`,
    documentId,
    content: "旧版本：部门负责人住宿标准为900元。",
    vector: [0.4, 0.5, 0.6],
  },
]);

console.log("旧版本 Chunk 数量：",
  repository.findAll().filter(c => c.documentId === documentId).length
);

// 第二次：替换为新版本（3 个 Chunk）
repository.replaceDocumentWithChunks(newDocument, [
  {
    id: `${documentId}-chunk-001`,
    documentId,
    content: "新版本：普通员工住宿标准为600元。",
    vector: [0.2, 0.3, 0.4],
  },
  {
    id: `${documentId}-chunk-002`,
    documentId,
    content: "新版本：部门负责人住宿标准为1000元。",
    vector: [0.5, 0.6, 0.7],
  },
  {
    id: `${documentId}-chunk-003`,
    documentId,
    content: "新版本：住宿超标准必须提前申请。",
    vector: [0.7, 0.8, 0.9],
  },
]);

const finalChunks = repository.findAll().filter(
  chunk => chunk.documentId === documentId
);

console.log("新版本 Document：", finalChunks.length);
console.log("新版本 Chunk 数量：", finalChunks.length);
console.log("新版本 Chunk 内容：",
  finalChunks.map(chunk => chunk.content)
);