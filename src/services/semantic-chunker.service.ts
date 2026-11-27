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

  private isSameHeadingPath(
    currentPath: HeadingPathItem[],
    nextPath: HeadingPathItem[],
  ): boolean {
    if (currentPath.length !== nextPath.length) {
      return false;
    }

    return currentPath.every((item, index) => {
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
        if (currentChunk) {
          chunks.push(currentChunk);
        }
        // 有超长的句子
        if (sentence.length > MAX_SIZE) {
          const sentenceChunks = this.splitLongSentence(sentence);
          sentenceChunks.forEach((ss, index) => {
            if (index === sentenceChunks.length - 1) {
              currentChunk = ss;
            } else {
              chunks.push(ss);
            }
          });
        } else {
          currentChunk = sentence;
        }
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

  private createChunk(
    content: string,
    headingPath: HeadingPathItem[],
    chunkIndex: number,
  ): Chunk {
    return { content, headingPath: [...headingPath], chunkIndex };
  }

  private splitLongList(block: Extract<DocumentBlock, { type: "list" }>) {
    let content = "";
    const chunks: string[] = [];

    block.items.forEach((item, index) => {
      const listItem = block.ordered ? `${index + 1}. ${item}` : `- ${item}`;
      const separator = content ? "\n" : "";
      const nextLength = content.length + separator.length + listItem.length;

      if (content && nextLength > MAX_SIZE) {
        chunks.push(content);
        content = listItem;
      } else {
        content = content ? `${content}\n${listItem}` : listItem;
      }
    });

    if (content) {
      chunks.push(content);
    }

    return chunks;
  }

  split(blocks: DocumentBlock[]): Chunk[] {
    const chunks: Chunk[] = [];

    let currentContent = "";
    let currentPath: HeadingPathItem[] = [];

    for (const block of blocks) {
      const blockContent = this.formatBlock(block);
      const nextPath = block.headingPath;

      // 1、判断标题路径是否发生变化
      if (!this.isSameHeadingPath(currentPath, nextPath)) {
        // 2、保存之前的chunk
        if (currentContent) {
          chunks.push(
            this.createChunk(currentContent, currentPath, chunks.length),
          );
        }
        // 3、开启新的主题
        currentContent = "";
        currentPath = [...nextPath];
      }
      // 4、Heading不参与正文累计
      if (!blockContent) {
        continue;
      }
      // 处理超长paragraph
      if (block.type === "paragraph" && blockContent.length > MAX_SIZE) {
        if (currentContent) {
          chunks.push(
            this.createChunk(currentContent, currentPath, chunks.length),
          );
          currentContent = "";
        }
        // 拆分当前超长段落
        const paragraphChunks = this.splitLongParagraph(blockContent);

        paragraphChunks.forEach((content, index) => {
          if (index === paragraphChunks.length - 1) {
            currentContent = content;
          } else {
            chunks.push(this.createChunk(content, currentPath, chunks.length));
          }
        });

        continue;
      }

      const separator = currentContent ? "\n\n" : "";

      const nextLength =
        currentContent.length + separator.length + blockContent.length;

      if (currentContent && nextLength > MAX_SIZE) {
        chunks.push(
          this.createChunk(currentContent, currentPath, chunks.length),
        );
        // 当前 Block 开启新的 Chunk
        currentContent = blockContent;
      } else {
        // 5. 累积正文
        currentContent = currentContent
          ? `${currentContent}\n\n${blockContent}`
          : blockContent;
      }
    }

    // 6. 保存最后一个 Chunk
    if (currentContent) {
      chunks.push(this.createChunk(currentContent, currentPath, chunks.length));
    }

    return chunks;
  }
}
