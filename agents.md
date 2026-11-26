# AGENTS.md

给 AI 编码代理（以及人类协作者）的本仓库工作指南。开始改代码前请先读完本文件，再看 `project_progress.md` 了解当前完成度与已知阻塞。

---

## 1. 这个项目是什么

**实际内容**：一个中文的 RAG（检索增强生成）知识库问答服务，用于回答企业制度类问题（差旅报销标准等）。

**流水线**：问题 → Embedding → 混合检索（向量 + 关键词，RRF 融合）→ LLM 重排序 → 拼装 Prompt → LLM 生成答案 → HTTP 返回。

**名称警示**：仓库名是 `game-mate`，但代码里**没有任何游戏相关功能**。测试语料是「黑神话：悟空-黑风山攻略」和企业差旅制度混用的。在确认产品方向前，不要假设要写游戏逻辑，也不要大面积重命名。

**服务接口**（`src/app.ts`）：
- `GET /health` — 健康检查
- `POST /api/chat` — body `{ "query": string }`，返回 `{ success, data: { query, answer } }`

---

## 2. 运行与验证命令

```bash
npm install

# 当前 package.json 的 dev 脚本（跑的是 Mock 流水线，不消耗 API 额度）
npm run dev            # = npx tsx src/test-rag.ts

# 真正启动 HTTP 服务 —— 目前会崩溃，见第 5 节
npx tsx src/app.ts

# 类型检查（当前 49 个错误，是已知状态，别误以为是你改坏的）
npx tsc --noEmit

# 单个手工验证脚本（无测试框架，全靠这些脚本）
npx tsx src/test-keyword-retrieval.ts
npx tsx src/test-postgres.ts
```

- `npm test` 是占位脚本，会**故意失败**（`echo "Error: no test specified" && exit 1`）。没有 Jest/Vitest，不要假装有。
- 所有 `src/test-*.ts` 是**手工运行的验证脚本**，不是自动化测试。它们会打印日志、断言散落在注释里、部分向真实数据库写入数据。
- 所有脚本直接用 `npx tsx` 跑 TS 源码，**没有编译产物**。`package.json` 的 `main: index.js` 指向一个不存在的文件。

---

## 3. 目录与模块地图

```
src/
├── app.ts                          # 唯一入口：依赖手工组装 + Express 路由
├── controllers/
│   └── chat.controller.ts          # 参数校验、统一 JSON 响应、错误兜底
├── services/
│   ├── embedding.service.ts        # interface EmbeddingService { embed(text) }
│   ├── qwen-embedding.service.ts   # 阿里云 Qwen text-embedding-v4，768 维（走 OpenAI SDK 兼容协议）
│   ├── retrieval.service.ts        # interface RetrievalService { search(query, queryVector, topK) }
│   ├── sqlite-retrieval.service.ts # 全表扫 + 余弦相似度（无索引，暴力检索）
│   ├── keyword-retrieval.service.ts# 中文相邻双字分词 + 子串命中计数
│   ├── hybrid-retrieval.service.ts # 两路并行检索 + RRF(k=60) 融合
│   ├── rrfusion.service.ts         # RRF 的独立纯函数实现（未被引用，重复逻辑）
│   ├── in-memory-retrieval.service.ts # 3 条硬编码语料的演示用检索（仍被 test-real-rag 使用）
│   ├── rerank.service.ts           # interface RerankService
│   ├── deepseek-rerank.service.ts  # 让 LLM 给候选 0~1 打分，返回 JSON
│   ├── llm.service.ts              # interface LLMService { chat(messages) }
│   ├── deepseek-llm.service.ts     # DeepSeek chat/completions，默认模型 deepseek-flash
│   ├── rag.service.ts              # 核心编排：检索 → 重排 → 上下文 → Prompt → LLM
│   ├── chunker.service.ts          # 定长字符切分 + overlap（按 Unicode 码点）
│   ├── ingestion.service.ts        # 仅 Postgres：切分 → 批量向量化 → 事务写入
│   ├── mock-services.ts            # 四个 Mock 实现，供离线调试
│   └── parsers/
│       ├── document-parser.ts      # interface DocumentParser
│       └── markdown-parser.ts      # Markdown → Heading/Paragraph/List block（未接入主管线）
├── repositories/
│   ├── vector-store.repository.ts  # SQLite 仓储（documents / chunks 两张表）
│   └── postgres.repository.ts      # Postgres + pgvector 仓储
├── config/
│   ├── database.ts                 # SQLite 建表/建索引 + 导出全局 db
│   └── postgres.ts                 # pg Pool
├── types/
│   ├── rag.types.ts                # ChatMessage / RetrievalResult / StoredChunk
│   ├── postgres.types.ts           # DocumentRecord / ChunkRecord / SimilarChunkRecord
│   └── document.types.ts           # 五种 DocumentBlock
└── test-*.ts                       # 21 个手工脚本，占 src 体积约 1/3
```

---

## 4. 架构约定（改动请遵守）

**依赖注入**
`RAGService` 只依赖四个接口：`EmbeddingService`、`RetrievalService`、`RerankService`、`LLMService`。新增模型厂商请**实现接口 + 在 `app.ts` 手工装配**，不要往 `RAGService` 里塞 `if (provider === ...)`。现有装配是纯手写 new，没有容器、没有配置文件驱动。

**两套存储并存，别混用**
| | SQLite (`data/rag.db`) | Postgres (`docker-compose.yml`) |
|---|---|---|
| 代码 | `vector-store.repository.ts` | `postgres.repository.ts` |
| 检索 | 应用层余弦相似度，768 维 | pgvector `<=>` 距离，硬校验 768 维 |
| 入库 | 无 service 层，只有 repository 方法 | `IngestionService.ingestDocument`，单事务 |
| 现状 | `app.ts` 实际使用 | 已跑通但**未接入 HTTP** |

`app.ts` 选了 SQLite，Postgres 全链路是一条并行的、更完整的实验分支。迁移/改动数据层前先问清楚走哪条路。

**类型约定**
- `StoredChunk` 的向量字段叫 `embedding`，但 `vector-store.repository.ts` 里读写用的是 `vector` —— 这是当前 49 个类型错误的主要来源之一。动这块要**两边一起改**。
- `DocumentRecord` 定义在 `types/postgres.types.ts`（`{id,name,createdAt,updatedAt}`），但 `vector-store.repository.ts` 从 `types/rag.types.ts` 导入 —— 另一个类型错误源。SQLite 侧实际用的是 `{id,filename,createdAt}`。修的时候先决定统一形状。
- `tsconfig` 开了 `strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`verbatimModuleSyntax`。所以：可选属性要用 `...(v ? {k:v} : {})` 而非 `k: undefined`；导入**类型必须写 `import type`**；所有 `import` 要带 `.js` 后缀（ESM + nodenext）。

**代码风格**
- 模块使用 ESM（`"type": "module"`），相对导入一律 `.js` 后缀。
- 中文注释，注释用于解释「做什么」的段落编号（如 `// 1. 用户问题向量化`），不要写废话注释。
- 日志用 `console.log` 加 `[模块名]` 前缀，例如 `[RAG]`、`[Database]`。没有日志库。
- 错误处理：边界处（HTTP、外部 API）抛 `Error` 并带上下文；`ChatController` 统一兜底成 500。

---

## 5. 已知阻塞（动手前必读）

1. **`app.ts` 无法启动** —— 它 `import { GeminiEmbeddingService }`，但该类已被删除，现在只有 `QwenEmbeddingService`（构造签名是 `(apiKey, baseURL)`）。`npx tsx src/app.ts` 直接 `SyntaxError: does not provide an export named 'GeminiEmbeddingService'`。同样被 5 个 `test-*.ts` 引用。**这是最高优先级修复项。**
2. **`npx tsc --noEmit` 有 49 个错误**，分布在类型不一致、旧实现残留、已删除 API 的调用点上。不要把「类型全绿」当作既有基线。
3. **注释掉的大段代码是活代码的旧版本**：`ingestion.service.ts` 的 SQLite `ingest`/`update`（约 100 行注释）、`test-postgres-ingestion.ts` 的入库调用、`test-chunker.ts` 的旧用例。不要直接删除，先确认对应功能是否已在新路径上实现。
4. **Embedding 厂商处于切换中途**：`.env` 里 `GEMINI_API_KEY`、`QWEN_API_KEY`、`DEEPSEEK_API_KEY` 都有值。代码与数据（SQLite 内 26 条全部 768 维）指向 Qwen。Gemini 依赖 `@google/genai` 仍在 `package.json` 但已无实现代码。
5. **数据目录被测试污染**：SQLite 里 9 个文档有 7 个是 `delete-target-test.txt` / `delete-keep-test.txt` 之类的测试残留。写检索相关验证时注意先过滤。
6. **安全**：`.env` 内含**真实可用的 API Key 与数据库密码**，且仓库**没有 `.gitignore`、没有 git 初始化**。不要把这些值复制到任何新文件、日志或提交里；如果要 `git init`，必须**先**加 `.gitignore`（`.env`、`data/`、`node_modules/`）。

---

## 6. 代理工作规范

- **改数据层**：同时检查 SQLite 与 Postgres 两条路径，或明确只动一条并在最终答复里说明。
- **改 Embedding**：维度必须与库内既有向量一致（当前 768）。换维度等于所有存量数据失效。
- **新增外部 API 调用**：参照 `deepseek-*.service.ts` 的写法（`fetch` + `response.ok` 检查 + 显式错误信息 + 解析结果做形状校验），不要裸 `await response.json()`。
- **验证方式**：没有测试框架，改完请用 `npx tsc --noEmit` 对比错误数变化，并跑一个相关 `test-*.ts` 脚本贴出结果。**不要声称「测试通过」而没有实际运行。**
- **不要顺手做的重构**：全仓重命名、引入 DI 容器、换 ORM、增加抽象层、把 `console.log` 换成日志库。当前项目的首要问题是「跑不起来」，不是「不够优雅」。
- **不要新增依赖**，除非任务明确需要；现有依赖 `express 5`、`better-sqlite3`、`pg`、`openai`、`@google/genai` 已覆盖主要需求。

---

## 7. 环境

- Windows / PowerShell 5.1 为主要开发环境（脚本里请避免 `&&`，用 `;`）。
- Node.js ESM，`tsx` 直跑 TS。
- Postgres 由 `docker-compose.yml` 提供，镜像 `pgvector/pgvector:pg17`，映射 `127.0.0.1:5432`。表 `documents` / `chunks` / `vector_test` **已存在于运行中的实例**，但仓库里**没有建表 SQL 或迁移文件** —— 重建环境时需要手工执行 DDL 或补迁移脚本。
- 端口：服务 `8888`（`.env: PORT`），Postgres `5432`。
