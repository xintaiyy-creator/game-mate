import type {
  DocumentBlock,
  Chunk,
  ParagraphBlock,
  ListBlock,
  HeadingPathItem,
} from "../types/document.types.js";

const MAX_SIZE = 800;

export class SemanticChunker {
  private formatBlock(block: DocumentBlock): string {
    switch (block.type) {
      case "heading":
        return "";

      case "paragraph":
        return block.content;

      case "list":
        return block.items
          .map((item, index) =>
            block.ordered ? `${index + 1}. ${item}` : `- ${item}`,
          )
          .join("\n");
    }
    return "";
  }

  private canAppendBlock(
    currentChunk: Chunk,
    block: ParagraphBlock | ListBlock,
  ): boolean {}

  // 只有两个标题路径完全相同，或者其中一个是另一个的完整前缀，才认为属于同一主题
  private isSameTopic(
    currentPath: HeadingPathItem[],
    nextPath: HeadingPathItem[],
  ): boolean {
    if (currentPath.length === 0 || nextPath.length === 0) {
      return currentPath.length === nextPath.length;
    }

    const minLength = Math.min(currentPath.length, nextPath.length);

    return currentPath.slice(0, minLength).every((item, index) => {
      const nextItem = nextPath[index];

      return (
        item.level === nextItem?.level && item.content === nextItem?.content
      );
    });
  }

  // 处理 Paragraph
  private splitLongParagraph(content: string): string[] {
    let currentChunk = "";
    const chunks: string[] = [];
    const sentences = this.splitSentences(content);

    for (const sentence of sentences) {
      // 判断追加后是否超过 MAX_SIZE
      // 没超过：追加
      if (currentChunk.length + sentence.length <= MAX_SIZE) {
        currentChunk += sentence;
        // 超过：保存当前 Chunk，开启新的 Chunk
      } else {
        chunks.push(currentChunk);
        currentChunk = sentence;
      }
    }
    // 循环结束后，统一保存最后一个 Chunk
    if (currentChunk) {
      chunks.push(currentChunk);
    }

    return chunks;
  }
  // 长句拆分
  private splitSentences(content: string): string[] {
    return content
      .split(/(?<=[。！？；.!?])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    // 在这里继续处理
  }

  // 超长句子拆分
  private splitLongSentence(sentence: string): string[] {
    const splitSentences: string[] = [];
    for (let i = 0; i < Math.ceil(sentence.length / MAX_SIZE); i++) {
      splitSentences.push(sentence.slice(i * MAX_SIZE, (i + 1) * MAX_SIZE));
    }
    return splitSentences;
  }

  split(blocks: DocumentBlock[]): Chunk[] {}
}
