import type {
  HybridRetrievalResult,
  RerankedRetrievalResult,
} from "../../types/rag.types.js";
import type { RerankService } from "../../interfaces/rerank.interface.js";
import type { DeepSeekResponse } from "../llm/deepseek-llm.service.js";

interface RerankItem {
  id: string;
  score: number;
}

export class DeepSeekRerankService implements RerankService {
  constructor(
    private apiKey: string,
    private model = "deepseek-chat",
    private baseURL = "https://api.deepseek.com",
  ) {}

  async rerank(params: {
    query: string;
    candidates: HybridRetrievalResult[];
    topN: number;
  }): Promise<RerankedRetrievalResult[]> {
    const { query, candidates, topN } = params;

    if (!Number.isInteger(topN) || topN <= 0) {
      throw new Error("topN must be a positive integer");
    }

    if (!query.trim()) {
      throw new Error("Query cannot be empty");
    }

    if (candidates.length === 0) {
      return [];
    }

    const prompt = `
你是一个专业的企业知识库检索排序助手。

请判断每条候选资料与用户问题的相关程度。

评分标准：
- 1.0：直接回答用户问题
- 0.8：高度相关，能提供关键答案
- 0.5：有一定关联，但不能直接回答
- 0.2：关联较弱
- 0.0：完全无关

注意：
1. 只根据资料内容和用户问题判断。
2. 不要补充资料中不存在的信息。
3. 每条候选资料都必须评分。
4. 按 score 从高到低排序。
5. 只能返回 JSON，不要输出 Markdown 或解释。
6. headingPath 是资料的上下文信息，
   必须结合标题层级和正文判断资料所属的实体。
7. 当标题明确指出资料所属对象时，
   可以依据标题确定正文描述的对象。

输出格式：
{
  "results": [
    { "id": "chunk-001", "score": 0.95 }
  ]
}

用户问题：
${query}

候选资料：
${JSON.stringify(
  candidates.map((item) => ({
    id: item.id,
    headingPath: item.metadata?.headingPath ?? [],
    content: item.content,
  })),
  null,
  2,
)}
`;

    const endpoint = `${this.baseURL.replace(/\/+$/, "")}/chat/completions`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({
        model: this.model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        stream: false,
        thinking: {
          type: "disabled",
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `DeepSeek Rerank API error: ${response.status} ${errorText}`,
      );
    }

    const data = (await response.json()) as DeepSeekResponse;

    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("DeepSeek Rerank returned empty content");
    }

    console.log("\n[Rerank] DeepSeek 原始返回：");
    console.log(content);

    let parsed: { results: RerankItem[] };

    try {
      parsed = JSON.parse(content) as { results: RerankItem[] };
    } catch {
      throw new Error(`DeepSeek Rerank returned invalid JSON: ${content}`);
    }

    if (!Array.isArray(parsed.results)) {
      throw new Error("Rerank results must be an array");
    }

    const candidateMap = new Map(candidates.map((item) => [item.id, item]));

    const seen = new Set<string>();

    const ranked = parsed.results
      .filter((item) => {
        if (
          !item ||
          typeof item.id !== "string" ||
          typeof item.score !== "number" ||
          !Number.isFinite(item.score) ||
          item.score < 0 ||
          item.score > 1 ||
          !candidateMap.has(item.id) ||
          seen.has(item.id)
        ) {
          return false;
        }

        seen.add(item.id);
        return true;
      })
      .map((item) => ({
        ...candidateMap.get(item.id)!,
        rerankScore: item.score,
      }))
      .sort((a, b) => (b.rerankScore ?? 0) - (a.rerankScore ?? 0));
    if (seen.size !== candidates.length) {
      console.warn(
        `[Rerank] 候选数量不一致：输入 ${candidates.length}，返回 ${seen.size}`,
      );
    }
    return ranked.slice(0, topN);
  }
}
