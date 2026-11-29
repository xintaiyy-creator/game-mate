export interface HeadingPathItem {
  level: number;
  content: string;
}

interface BaseBlock {
  headingPath: HeadingPathItem[];
}

export interface HeadingBlock extends BaseBlock {
  type: "heading";
  content: string;
  level: number;
}

export interface ParagraphBlock extends BaseBlock {
  type: "paragraph";
  content: string;
}

export interface ListBlock extends BaseBlock {
  type: "list";
  ordered: boolean;
  items: string[];
}

export interface TableBlock extends BaseBlock {
  type: "table";
  headers: string[];
  rows: string[][];
  caption?: string;
}

export interface ImageBlock extends BaseBlock {
  type: "image";
  imageUrl?: string;
  altText?: string;
  caption?: string;
}

export type DocumentBlock =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | ImageBlock;

export interface DocumentParser {
  parse(content: string): DocumentBlock[];
}

export interface Chunk {
  content: string;
  headingPath: HeadingPathItem[];
  chunkIndex: number;
}
