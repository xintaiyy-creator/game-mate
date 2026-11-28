import { cpuUsage } from "node:process";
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
  private splitLongParagraph(content: string, maxSize = MAX_SIZE): string[] {
    let currentChunk = "";
    const chunks: string[] = [];
    const sentences = this.splitSentences(content);

    for (const sentence of sentences) {
      // 单个句子已经超过上限
      if (sentence.length > maxSize) {
        if (currentChunk) {
          chunks.push(currentChunk);
          currentChunk = "";
        }

        const sentenceChunks = this.splitLongSentence(sentence, maxSize);

        chunks.push(...sentenceChunks.slice(0, -1));

        currentChunk = sentenceChunks[sentenceChunks.length - 1] ?? "";

        continue;
      }

      if (currentChunk.length + sentence.length <= maxSize) {
        currentChunk += sentence;
      } else {
        if (currentChunk) {
          chunks.push(currentChunk);
        }

        currentChunk = sentence;
      }
    }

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
  private splitLongSentence(sentence: string, maxSize = MAX_SIZE): string[] {
    const result: string[] = [];

    for (let i = 0; i < sentence.length; i += maxSize) {
      result.push(sentence.slice(i, i + maxSize));
    }

    return result;
  }

  private createChunk(
    content: string,
    headingPath: HeadingPathItem[],
    chunkIndex: number,
  ): Chunk {
    return { content, headingPath: [...headingPath], chunkIndex };
  }

  private splitLongList(
    block: Extract<DocumentBlock, { type: "list" }>,
  ): string[] {
    let currentChunk = "";
    const chunks: string[] = [];

    block.items.forEach((item, index) => {
      const marker = block.ordered ? `${index + 1}. ` : "- ";

      const listItem = `${marker}${item}`;

      // 1. 处理单个超长列表项
      if (listItem.length > MAX_SIZE) {
        if (currentChunk) {
          chunks.push(currentChunk);
          currentChunk = "";
        }

        const indent = " ".repeat(marker.length);

        const itemChunks = this.splitLongParagraph(
          item,
          MAX_SIZE - marker.length,
        );

        itemChunks.forEach((content, chunkIndex) => {
          const prefix = chunkIndex === 0 ? marker : indent;
          const formattedContent = `${prefix}${content}`;

          if (chunkIndex === itemChunks.length - 1) {
            currentChunk = formattedContent;
          } else {
            chunks.push(formattedContent);
          }
        });

        return;
      }

      // 2. 普通列表项组合
      const separator = currentChunk ? "\n" : "";

      const nextLength =
        currentChunk.length + separator.length + listItem.length;

      if (currentChunk && nextLength > MAX_SIZE) {
        chunks.push(currentChunk);
        currentChunk = listItem;
      } else {
        currentChunk = currentChunk ? `${currentChunk}\n${listItem}` : listItem;
      }
    });

    // 3. 保存最后一个 Chunk
    if (currentChunk) {
      chunks.push(currentChunk);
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
      // 处理超长 List
      if (block.type === "list" && blockContent.length > MAX_SIZE) {
        // 1. 保存之前累积的内容
        if (currentContent) {
          chunks.push(
            this.createChunk(currentContent, currentPath, chunks.length),
          );
          currentContent = "";
        }

        // 2、拆分列表
        const listChunks = this.splitLongList(block);

        // 3、保存前面的chunk,最后一段留给后续内容
        listChunks.forEach((content, index) => {
          if (index === listChunks.length - 1) {
            currentContent = content;
          } else {
            chunks.push(this.createChunk(content, currentPath, chunks.length));
          }
        });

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
