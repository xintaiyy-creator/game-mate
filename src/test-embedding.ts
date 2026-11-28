
import "dotenv/config";
import { QwenEmbeddingService } from "./services/qwen-embedding.service.js";

const apiKey = process.env.QWEN_API_KEY;

if (!apiKey) {
  throw new Error("QWEN_API_KEY is missing");
}

const embedding = new QwenEmbeddingService(apiKey, process.env.QWEN_BASE_URL ?? "");

// 计算余弦相似度
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("Vector dimensions do not match");
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const valueA = a[i];
    const valueB = b[i];

    if (valueA === undefined || valueB === undefined) {
      throw new Error("Invalid vector value");
    }

    dot += valueA * valueB;
    normA += valueA ** 2;
    normB += valueB ** 2;
  }

  if (normA === 0 || normB === 0) {
    throw new Error("Cannot calculate similarity for zero vector");
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}


async function main() {
  const textA = "普通员工出差住宿超过公司规定标准怎么办？";
  const textB = "员工出差入住酒店超出报销标准，需要履行什么手续？";
  const textC = "公司的年假制度和休假天数是如何规定的？";

  const [vectorA, vectorB, vectorC] = await Promise.all([
    embedding.embed(textA),
    embedding.embed(textB),
    embedding.embed(textC),
  ]);

  console.log("向量维度：", vectorA.length);

  console.log(
    "A 与 B 相似度：",
    cosineSimilarity(vectorA, vectorB).toFixed(4)
  );

  console.log(
    "A 与 C 相似度：",
    cosineSimilarity(vectorA, vectorC).toFixed(4)
  );
}

main().catch(console.error);
