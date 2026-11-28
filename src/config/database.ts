import Database from "better-sqlite3";
import type { Database as DatabaseType } from "better-sqlite3";
import path from "node:path";

const dbPath = path.resolve("data/rag.db");

// 创建数据库连接并初始化数据库
export function createDatabase(): DatabaseType {
  const database = new Database(dbPath);

  // 开启外键约束
  database.pragma("foreign_keys = ON");

  // 开启 WAL 模式
  database.pragma("journal_mode = WAL");

  // 创建文档表
  database.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // 创建 Chunk 表
  database.exec(`
    CREATE TABLE IF NOT EXISTS chunks (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      content TEXT NOT NULL,
      vector TEXT NOT NULL,
      metadata TEXT,

      FOREIGN KEY (document_id)
        REFERENCES documents(id)
        ON DELETE CASCADE
    );
  `);

  // 创建索引
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_chunks_document_id
    ON chunks(document_id);
  `);

  console.log(`[Database] SQLite connected: ${dbPath}`);
  console.log("[Database] Tables initialized");

  return database;
}

// 保留原有全局连接，兼容现有项目代码
export const db: DatabaseType = createDatabase();
