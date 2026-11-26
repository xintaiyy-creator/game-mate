import { Chunker } from "./services/chunker.service.js";
import type { EmbeddingService } from "./services/embedding.service.js";

import { IngestionService } from "./services/ingestion.service.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

const fakeEmbedding: EmbeddingService = {
  async embed(text) {
    const vector = new Array(768).fill(0);
    vector[0] = text.length / 100;
    vector[1] = 1;
    return vector;
  },
};
const chunker = new Chunker(100, 20);
const repository = new VectorStoreRepository();
const ingestion = new IngestionService(chunker, fakeEmbedding, repository);

function copyDocChunks(documentId: string) {
  const document = repository.findDocumentById(documentId);
  if (!document) {
    throw new Error(`Document not found: ${documentId}`);
  }
  const chunks = repository
    .findAll()
    .filter((chunk) => chunk.documentId === documentId);

  const backDocument = { ...document };
  const backChunks = chunks.map((chunk) => ({
    id: chunk.id,
    documentId: chunk.documentId,
    content: chunk.content,
    vector: chunk.vector.map((v) => v),
    metadata: chunk.metadata ? { ...chunk.metadata } : undefined,
  }));
  return {
    document: backDocument,
    chunks: backChunks,
  };
}

async function main() {
  let aId = "";
  let bId = "";
  try {
    const resultA = await ingestion.ingest({
      filename: "delete-target-test.txt",
      content: `
      这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，
      这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，
      这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，这是删除测试文档A，
    `,
    });
    aId = resultA.documentId;

    console.log("入库结果：", resultA);

    const chunksA = repository
      .findAll()
      .filter((chunk) => chunk.documentId === resultA.documentId);

    console.log(
      "数据库实际保存的 Chunk 数量：",
      chunksA.length,
      chunksA.map((chunk) => chunk.id),
    );

    const resultB = await ingestion.ingest({
      filename: "delete-keep-test.txt",
      content: `
      这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，
      这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，这是保留的测试文档B，
    `,
    });

    bId = resultB.documentId;

    console.log("入库结果：", resultB);

    const chunksB = repository
      .findAll()
      .filter((chunk) => chunk.documentId === resultB.documentId);

    console.log(
      "数据库实际保存的 Chunk 数量：",
      chunksB.length,
      chunksB.map((chunk) => chunk.id),
    );

    const snapshotA = copyDocChunks(resultA.documentId);
    const snapshotB = copyDocChunks(resultB.documentId);
    console.log(
      "快照A的 Chunk 数量：",
      snapshotA.chunks.length,
      snapshotA.chunks.map((chunk) => chunk.id),
    );

    console.log(
      "快照B的 Chunk 数量：",
      snapshotB.chunks.length,
      snapshotB.chunks.map((chunk) => chunk.id),
    );

    repository.deleteDocumentById(resultA.documentId);
    console.log("已执行 A 文档删除");

    const afterDocumentA = repository.findDocumentById(resultA.documentId);
    const afterDocumentB = repository.findDocumentById(resultB.documentId);

    const afterChunks = repository.findAll();

    const afterChunksA = afterChunks.filter(
      (chunk) => chunk.documentId === resultA.documentId,
    );

    const afterChunksB = afterChunks.filter(
      (chunk) => chunk.documentId === resultB.documentId,
    );

    console.log(
      "删除快照A的 Chunk 数量：",
      afterChunksA.length,
      afterChunksA.map((chunk) => chunk.id),
    );

    console.log(
      "快照B的 Chunk 数量：",
      afterChunksB.length,
      afterChunksB.map((chunk) => chunk.id),
    );

    const documentADeleted = !afterDocumentA;
    console.log("A是否已删除：", documentADeleted);
    const documentUnchanged =
      !!afterDocumentB &&
      snapshotB.document?.id === afterDocumentB?.id &&
      snapshotB.document.filename === afterDocumentB.filename &&
      snapshotB.document.createdAt === afterDocumentB.createdAt;
    console.log("删除后 B的document是否保持不变：", documentUnchanged);

    let chunksUnchanged = snapshotB.chunks.length === afterChunksB.length;
    snapshotB.chunks.forEach((beforeChunk) => {
      // 找到故障后的对应 Chunk
      const afterChunk = afterChunksB.find((ac) => beforeChunk.id === ac.id);
      if (!afterChunk) {
        chunksUnchanged = false;
      }
      // 比较 id、content、vector
      chunksUnchanged =
        chunksUnchanged &&
        !!afterChunk &&
        // 当前 Chunk 的比较结果
        beforeChunk.id === afterChunk?.id &&
        beforeChunk.content === afterChunk?.content &&
        beforeChunk.vector.length === afterChunk.vector.length &&
        beforeChunk.vector.every(
          (value, index) => value === afterChunk?.vector[index],
        );
    });
    console.log("删除后 Chunk 是否保持不变：", chunksUnchanged);
  } catch (err) {
    console.error("级联删除测试失败：", err);
    throw err;
  } finally {
    if (aId) {
      repository.deleteDocumentById(aId);
    }

    if (bId) {
      repository.deleteDocumentById(bId);
    }
    console.log("测试数据清理完成");
  }
}

main().catch((error) => {
  console.error("入库测试失败：", error);
  process.exitCode = 1;
});
