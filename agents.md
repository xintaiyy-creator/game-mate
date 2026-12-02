# AGENTS.md

给本仓库的编码代理和协作者。本文记录当前代码的运行方式与维护约定。`project_progress.md` 是早期盘点快照，其中的 SQLite 架构和错误数量属于历史记录。

## 1. 项目与运行路径

仓库名为 `game-mate`，实际是一个中文 RAG 知识库问答服务。测试语料包含企业制度和游戏攻略，产品代码按知识库服务维护。

- **问答**：`src/app.ts` 手工组装依赖。Qwen 生成 768 维查询向量，`HybridRetrievalService` 融合 pgvector 和 BM25 候选，DeepSeek 重排候选并生成答案。
- **入库**：`IngestionService` 通过 `MarkdownParser` 解析文档，经 `SemanticChunker` 分块和 Qwen 向量化，再由 `PostgresRepository` 事务写入。服务支持新增、更新和删除，当前由手工脚本调用。
- **HTTP**：`GET /health` 返回进程状态。`POST /api/chat` 接收 `{ "query": string }`，成功时返回 `{ "success": true, "data": { "query": "...", "answer": "..." } }`。
- **检索现状**：HTTP 入口构造了 BM25 服务，启动时尚未调用 `build()` 加载索引。`src/test.rag.ts` 演示了构建索引后执行混合检索。独立的 `rrfusion.service.ts` 当前未接入 HTTP。

## 2. 运行与验证

```powershell
npx tsx src/app.ts
npx tsc --noEmit
npx tsx src/test-chunker.ts
```

- `npm run dev` 当前执行 `src/test-ingestion.ts`，该脚本默认会尝试删除 PostgreSQL 中一个固定 ID 的文档。启动 HTTP 服务用 `npx tsx src/app.ts`。执行会写库的验证前，先检查脚本入口和目标数据库。
- `src/test-embedding.ts` 使用真实 Qwen API。`src/test-*.ts` 是手工验证脚本，`npm test` 是会返回失败的占位命令。
- 当前 `tsc --noEmit` 零错误。改代码后重新执行类型检查，并按改动范围运行一个相关的手工验证。报告实际运行结果。
- 安装前核对锁文件与 `package.json`。npm 锁文件仍有已移除依赖的记录，仓库也有 `yarn.lock`。

## 3. PostgreSQL 与配置

- 日常存储使用 PostgreSQL + pgvector。`docker-compose.yml` 使用 `pgvector/pgvector:pg17`，将数据库映射到 `127.0.0.1:5432`。仓库暂无建表迁移，初始化空库时需要准备 pgvector 扩展和 `documents`、`chunks` 表。
- 应用从 `PGHOST`、`PGPORT`、`PGDATABASE`、`PGUSER`、`PGPASSWORD` 读取连接设置。Compose 初始化使用 `POSTGRES_DB`、`POSTGRES_USER`、`POSTGRES_PASSWORD`。
- 从仓库根目录启动时，`src/config/model-api.ts` 读取进程环境和本地 `.env`，同名进程变量优先。模型配置项见 `.env.example`。`QWEN_API_KEY`、`QWEN_BASE_URL` 和 `DEEPSEEK_API_KEY` 必填，`DEEPSEEK_BASE_URL` 可选。HTTP 端口由 `PORT` 配置，应用默认使用 `3000`。
- 本地 `.env` 由 `.gitignore` 忽略，`.env.example` 只记录变量名。部署时可直接在运行环境中注入模型密钥。

## 4. 架构与编码约定

- 服务接口集中在 `src/interfaces/`（`*.interface.ts`），数据结构放在 `src/types/`。服务实现按职责组织在 `src/services/`，其中 `ingestion/` 负责解析、分块和入库，`retrieval/` 负责检索与融合，`rag/` 负责问答编排、问题分解和证据匹配，`embedding/`、`rerank/` 和 `llm/` 存放对应能力的实现。
- `RAGService` 依赖 `RetrievalService`、`RerankService` 和 `LLMService`。检索实现使用 `EmbeddingService` 生成查询向量。HTTP 依赖通过 `app.ts` 手工注入。
- 持久化类型放在 `src/types/postgres.types.ts`。`ChunkRow` 由 PostgreSQL 仓储处理，仓储负责将数据库返回的向量字符串转成 `number[]`。检索适配层负责将 pgvector 距离转换为 `RetrievalResult.score`。
- Embedding 与数据库现有向量统一为 **768 维**。更换模型时同时检查向量兼容性和存量数据迁移要求。
- 源码使用 ESM。相对导入使用 `.js` 后缀，纯类型使用 `import type`。保留 TypeScript 严格检查，尤其是 `noUncheckedIndexedAccess` 和 `exactOptionalPropertyTypes`。
- 日志沿用模块前缀，例如 `[RAG]`。外部 API 边界检查响应状态和返回结构。HTTP 参数校验及统一错误响应由 `ChatController` 负责。
- 优先复用仓储、服务接口和现有事务逻辑。依赖、表结构和架构调整按任务范围进行。
