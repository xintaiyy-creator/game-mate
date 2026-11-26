export class Chunker {
  constructor(
    private readonly chunkSize = 500,
    private readonly overlap = 80,
  ) {
    if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
      throw new Error("chunkSize must be a positive integer");
    }

    if (
      !Number.isInteger(overlap) ||
      overlap < 0 ||
      overlap >= chunkSize
    ) {
      throw new Error("overlap must be >= 0 and < chunkSize");
    }
  }

  split(text: string): string[] {
    const normalizedText = text.trim();

    if (!normalizedText) {
      return [];
    }

    // 使用 Unicode 字符数组，避免切断中文以外的特殊字符
    const chars = Array.from(normalizedText);

    const chunks: string[] = [];
    const step = this.chunkSize - this.overlap;

    for (let start = 0; start < chars.length; start += step) {
      const content = chars
        .slice(start, start + this.chunkSize)
        .join("")
        .trim();

      if (content) {
        chunks.push(content);
      }
    }

    return chunks;
  }
}