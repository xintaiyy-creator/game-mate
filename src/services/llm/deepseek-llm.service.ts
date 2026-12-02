import type { ChatMessage } from "../../types/rag.types.js";
import type { LLMService } from "../../interfaces/llm.interface.js";

export interface DeepSeekResponse {
  choices?: {
    message?: {
      content?: string | null;
    };
  }[];
}

export class DeepSeekLLMService implements LLMService {
  constructor(
    private apiKey: string,
    private model = "deepseek-flash",
    private baseURL = "https://api.deepseek.com",
  ) {}

  async chat(messages: ChatMessage[]): Promise<string> {
    const endpoint = `${this.baseURL.replace(/\/+$/, "")}/chat/completions`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        thinking: {
          type: "disabled",
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();

      throw new Error(`DeepSeek API error: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as DeepSeekResponse;

    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("DeepSeek returned empty content");
    }

    return content;
  }
}
