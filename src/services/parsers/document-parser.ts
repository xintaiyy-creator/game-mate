import type { DocumentBlock } from "../../types/document.types.js";

export interface DocumentParser {
  parse(content: string): DocumentBlock[];
}
