import type { ChatMessage } from "../types/rag.types.js";

export interface LLMService {
  chat(messages: ChatMessage[]): Promise<string>;
}
