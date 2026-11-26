import type { ChatMessage } from "../types/rag.types.js";
import type { LLMService } from "./llm.service.js";

interface DeepSeekResponse {
  choices?: {
    message?: {
      content?: string | null;
    };
  }[];
}

export class DeepSeekLLMService implements LLMService {
  constructor(
    private apiKey: string,
    private model = "deepseek-flash"
  ) {}

  async chat(messages: ChatMessage[]): Promise<string> {
    const response = await fetch(
      "https://api.deepseek.com/chat/completions",
      {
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
      }
    );
    

    if (!response.ok) {
      const errorText = await response.text();

      throw new Error(
        `DeepSeek API error: ${response.status} ${errorText}`
      );
    }

    const data = (await response.json()) as DeepSeekResponse;

    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("DeepSeek returned empty content");
    }

    return content;
  }
}