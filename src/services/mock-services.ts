
import type { EmbeddingService } from "./embedding.service.ts";
import type { RetrievalService } from "./retrieval.service.ts";
import type { RerankService } from "./rerank.service.ts";
import type { LLMService } from "./llm.service.ts";

import type {
  ChatMessage,
  RetrievalResult
} from "../types/rag.types.ts";

/**
 * 1. 模拟 Embedding 服务
 */
export class MockEmbeddingService implements EmbeddingService {
  async embed(text: string): Promise<number[]> {
    console.log("\n[Embedding] 正在向量化：", text);

    // 模拟一个 4 维向量
    return [0.12, 0.35, 0.67, 0.89];
  }
}

/**
 * 2. 模拟 Retrieval 服务
 */
export class MockRetrievalService implements RetrievalService {
  async search(params: {
    query: string;
    queryVector: number[];
    topK: number;
  }): Promise<RetrievalResult[]> {

    console.log("\n[Retrieval] 开始检索");
    console.log("查询向量：", params.queryVector);
    console.log("TopK：", params.topK);

    const mockData: RetrievalResult[] = [
      {
        id: "chunk-001",
        content: "普通员工国内出差住宿标准为500元/晚。",
        score: 0.82
      },
      {
        id: "chunk-002",
        content: "部门负责人国内出差住宿标准为900元/晚。",
        score: 0.91
      },
      {
        id: "chunk-003",
        content: "普通员工住宿超标准时，必须提前向直属领导提交书面申请并获得批准。",
        score: 0.75
      }
    ];

    return mockData.slice(0, params.topK);
  }
}

/**
 * 3. 模拟 Rerank 服务
 */
export class MockRerankService implements RerankService {
  async rerank(params: {
    query: string;
    candidates: RetrievalResult[];
    topN: number;
  }): Promise<RetrievalResult[]> {

    console.log("\n[Rerank] 开始重新排序");

    // 模拟模型对候选内容的相关性判断
    const reranked = params.candidates.map(item => ({
      ...item,
      rerankScore:
        item.id === "chunk-003" ? 0.98 :
        item.id === "chunk-001" ? 0.90 :
        0.30
    }));

    return reranked
      .sort((a, b) =>
        (b.rerankScore ?? 0) - (a.rerankScore ?? 0)
      )
      .slice(0, params.topN);
  }
}

/**
 * 4. 模拟 LLM 服务
 */
export class MockLLMService implements LLMService {
  async chat(messages: ChatMessage[]): Promise<string> {

    console.log("\n[LLM] 收到以下消息：");

    console.log(JSON.stringify(messages, null, 2));

    // 暂时不调用真正的大模型
    return "根据制度资料，普通员工住宿超标准时，必须提前向直属领导提交书面申请并获得批准。";
  }
}
