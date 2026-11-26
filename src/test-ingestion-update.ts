import "dotenv/config";

import { Chunker } from "./services/chunker.service.js";
import type { EmbeddingService } from "./services/embedding.service.js";
import { IngestionService } from "./services/ingestion.service.js";
import { VectorStoreRepository } from "./repositories/vector-store.repository.js";

// 模拟 Embedding：返回 768 维向量
const fakeEmbedding: EmbeddingService = {
  async embed(text) {
    const vector = new Array(768).fill(0);
    vector[0] = text.length / 100;
    vector[1] = 1;
    return vector;
  },
};

function createFailEmbedding(): EmbeddingService {
  let count = 0;
  return {
    async embed(text) {
      count++;
      if (count === 3) {
        throw new Error("Simulated Embedding API failure");
      }

      const vector = new Array(768).fill(0);
      vector[0] = text.length / 100;
      vector[1] = 1;
      return vector;
    },
  };
}

const failEmbedding = createFailEmbedding();

async function main() {
  const repository = new VectorStoreRepository();

  const ingestion = new IngestionService(
    new Chunker(50, 10),
    fakeEmbedding,
    repository,
  );

  let documentId = "";

  const ingestionV3 = new IngestionService(
    new Chunker(50, 10),
    failEmbedding,
    repository,
  );

  try {
    // 第一次：新增文档
    const created = await ingestion.ingest({
      filename: "update-test.txt",
      content: "旧版本内容。".repeat(20),
    });

    documentId = created.documentId;

    console.log("新增结果：", created);

    const oldChunks = repository
      .findAll()
      .filter((chunk) => chunk.documentId === documentId);

    console.log("旧 Chunk 数量：", oldChunks.length);

    // 第二次：更新同一份文档
    const updated = await ingestion.update(documentId, {
      filename: "update-test-v2.txt",
      content: "这是更新后的全新内容。".repeat(30),
    });

    console.log("更新结果：", updated);

    const newChunks = repository
      .findAll()
      .filter((chunk) => chunk.documentId === documentId);

    const document = repository.findDocumentById(documentId);

    console.log("新 Chunk 数量：", newChunks.length);
    console.log("文档记录：", document);
    console.log("新 Chunk 内容示例：", newChunks[0]?.content);

    const beforeFailureDocument = document ? { ...document } : null;

    const beforeFailureChunks = newChunks.map((chunk) => ({
      ...chunk,
      vector: [...chunk.vector],
    }));
    console.log("故障测试前 Chunk 数量：", beforeFailureChunks.length);

    // 验证
    console.log(
      "文档 ID 是否一致：",
      updated.documentId === created.documentId,
    );

    console.log(
      "创建时间是否保留：",
      document?.createdAt ===
        repository.findDocumentById(documentId)?.createdAt,
    );

    console.log(
      "是否全部替换为新内容：",
      newChunks.every((chunk) => chunk.content.includes("更新后")),
    );

    // 第3次，更新同一份文档
    try {
      const updatedv3 = await ingestionV3.update(documentId, {
        filename: "update-test-v3.txt",
        content: "这是故障测试的新版本内容。".repeat(30),
      });
      console.log("异常：更新意外成功，故障注入可能没有生效！");
      console.log("更新结果v3：", updatedv3);
    } catch (err) {
      console.log("捕获到预期的更新异常：", err);
    }

    const afterFailureDocument = repository.findDocumentById(documentId);

    const afterFailureChunks = repository
      .findAll()
      .filter((chunk) => chunk.documentId === documentId);

    console.log("故障后 Document：", afterFailureDocument);
    console.log("故障后 Chunk 数量：", afterFailureChunks.length);

    const documentUnchanged =
      beforeFailureDocument !== null &&
      afterFailureDocument !== null &&
      beforeFailureDocument?.id === afterFailureDocument?.id &&
      beforeFailureDocument.filename === afterFailureDocument.filename &&
      beforeFailureDocument.createdAt === afterFailureDocument.createdAt;
    console.log("故障后 Document 是否保持不变：", documentUnchanged);

    let chunksUnchanged =
      beforeFailureChunks.length === afterFailureChunks.length;
    beforeFailureChunks.forEach((beforeChunk) => {
      // 找到故障后的对应 Chunk
      const afterChunk = afterFailureChunks.find(
        (ac) => beforeChunk.id === ac.id,
      );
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
    console.log("故障后 Chunk 是否保持不变：", chunksUnchanged);
  } finally {
    // 清理测试数据
    if (documentId) {
      repository.deleteDocumentById(documentId);
      console.log("测试数据已清理");
    }
  }
}

main().catch(console.error);
