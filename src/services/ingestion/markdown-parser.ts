import type {
  HeadingPathItem,
  DocumentBlock,
} from "../../types/document.types.js";
import type { DocumentParser } from "../../interfaces/document-parser.interface.js";

export class MarkdownParser implements DocumentParser {
  parse(content: string): DocumentBlock[] {
    if (!content.trim()) {
      return [];
    }
    const lines = content.split(/\r?\n/);
    const blocks: DocumentBlock[] = [];
    let headingPath: HeadingPathItem[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";

      // 1、Heading
      const headingMatch = this.matchHeading(line);
      if (headingMatch) {
        const { level, content } = headingMatch;
        headingPath = this.updateHeadingPath(headingPath, level, content);
        blocks.push({
          type: "heading",
          level,
          content,
          headingPath: [...headingPath],
        });
        continue;
      }

      // 2、空行
      if (line.trim() === "") {
        continue;
      }

      // 3、List
      const listMatch = this.matchListItem(line);
      if (listMatch) {
        {
          const ordered = listMatch.ordered;
          const items: string[] = [];

          while (i < lines.length) {
            const currentLine = lines[i] ?? "";
            const currentListMatch = this.matchListItem(currentLine);

            if (
              currentLine.trim() === "" ||
              !currentListMatch ||
              currentListMatch.ordered !== ordered
            ) {
              if (currentLine.trim() !== "") {
                i--;
              }
              break;
            }

            items.push(currentListMatch?.content ?? "");

            i++;
          }
          blocks.push({
            type: "list",
            ordered,
            items,
            headingPath: [...headingPath],
          });
          continue;
        }
      }

      // 4、Paragraph
      const paragraphLines: string[] = [];

      while (i < lines.length) {
        const currentline = lines[i] ?? "";
        const currentHeadingMatch = this.matchHeading(currentline);
        const currentListMatch = this.matchListItem(currentline);
        if (
          currentline.trim() === "" ||
          currentHeadingMatch ||
          currentListMatch
        ) {
          if (currentHeadingMatch || currentListMatch) {
            i--;
          }
          break;
        }

        const paragraphMatch = currentline.match(/^\s*(.+)\s*$/);
        if (paragraphMatch && paragraphMatch[1]) {
          const content = paragraphMatch[1].trim();
          paragraphLines.push(content);
        }

        i++;
        continue;
      }
      blocks.push({
        type: "paragraph",
        content: paragraphLines.join(" "),
        headingPath: [...headingPath],
      });
    }

    return blocks;
  }

  private matchHeading(line: string) {
    const match = line.match(/^(#{1,6})\s+(.*)$/);

    if (!match || !match[1] || !match[2]?.trim()) {
      return null;
    }

    return {
      level: match[1].length,
      content: match[2].trim(),
    };
  }

  private updateHeadingPath(
    headingPath: HeadingPathItem[],
    level: number,
    content: string,
  ): HeadingPathItem[] {
    if (!Number.isInteger(level) || level < 1 || level > 6) {
      throw new Error("Invalid heading level");
    }

    const title = content.trim();

    if (!content.trim()) {
      return [...headingPath];
    }

    return [
      ...headingPath.filter((item) => item.level < level),
      { level, content: title },
    ];
  }

  private matchListItem(
    line: string,
  ): { ordered: boolean; content: string } | null {
    const unOrderedMatch = line.match(/^\s*[-*+]\s+(.+)$/);
    const orderedMatch = line.match(/^\s*\d+\.\s+(.+)$/);

    if (!unOrderedMatch && !orderedMatch) {
      return null;
    }
    const ordered = Boolean(orderedMatch);
    const content = orderedMatch?.[1] ?? unOrderedMatch?.[1] ?? "";

    return {
      ordered,
      content,
    };
  }
}
