# 项目进度报告（project_progress.md）

> 盘点时间：2026-11-26
> 盘点方式：通读 `src/` 全部 48 个文件 + 实际运行验证（`tsc` / `tsx` / 查库），不是只看代码猜状态。
> 结论一句话：**核心 RAG 算法链路已经跑通（Mock 版 100% 可运行），但 HTTP 服务入口编译不过，项目处于「原理验证完成、产品化未开始」阶段。**

---

## 1. 总览

| 维度 | 状态 |
|---|---|
| 核心 RAG 编排（检索 → 重排 → 生成） | ✅ 可运行（Mock 流水线 `npm run dev` 端到端通过） |
| 真实模型接入（Qwen Embedding / DeepSeek LLM+Rerank） | 🟡 代码已写好，但主流程装配断裂，未端到端验证 |
| 混合检索（向量 + 关键词 + RRF） | ✅ 单独验证通过（关键词检索实跑有结果） |
| HTTP 服务（Express） | ❌ **启动即崩**（`npx tsx src/app.ts` → SyntaxError） |
| 文档入库（Ingestion） | 🟡 仅 Postgres 路径有 service；SQLite 路径的 ingest/update 被整段注释 |
| 测试 | ❌ 无测试框架；`npm test` 占位必失败；21 个手工脚本 |
| 类型检查 | ❌ 49 个错误 |
| 工程化（git / lint / CI / 文档） | ❌ 无 `.git`、无 `.gitignore`、无 CI、本次才补文档 |

**粗略完成度**：算法核心约 75%，服务层约 20%，工程化约 5%。按「能对外提供问答服务」的目标衡量，整体约 **40%**。

---

## 2. 模块级状态

### 2.1 已可用（可直接跑）

| 模块 | 文件 | 说明 |
|---|---|---|
| RAG 编排 | `services/rag.service.ts` | 6 步流程清晰（向量化→召回→重排→上下文→Prompt→LLM），依赖 4 个接口 |
| Mock 全套 | `services/mock-services.ts` | 四件套 Mock，`npm run dev` 实际跑通并输出正确答案 |
| Chunker | `services/chunker.service.ts` | 定长 + overlap，按 Unicode 码点切，含参数校验 |
| 关键词检索 | `services/keyword-retrieval.service.ts` | 中文相邻双字分词，实跑返回 2 条命中 |
| SQLite 向量检索 | `services/sqlite-retrieval.service.ts` | 全表扫 + 余弦相似度，含维度/零向量校验 |
| RRF 混合检索 | `services/hybrid-retrieval.service.ts` | 两路并行 + RRF(k=60)，metadata 保留双路排名 |
| Qwen Embedding | `services/qwen-embedding.service.ts` | OpenAI SDK 兼容协议，严格校验 768 维与数值合法性 |
| DeepSeek LLM | `services/deepseek-llm.service.ts` | 有 `response.ok` 检查与空内容校验 |
| DeepSeek Rerank | `services/deepseek-rerank.service.ts` | 最完整的一块：Prompt 约定 JSON、解析后做**严格形状校验**（id 存在/score∈[0,1]/去重/排序/topN） |
| SQLite 仓储 | `repositories/vector-store.repository.ts` | 含事务版 `saveDocumentWithChunks` / `replaceDocumentWithChunks`，级联删除靠外键 |
| Postgres 仓储 | `repositories/postgres.repository.ts` | pgvector `<=>` 检索，批量插入用参数化多值 |

### 2.2 半成品 / 未接线

| 模块 | 问题 |
|---|---|
| `app.ts` | 装配层引用已删除的 `GeminiEmbeddingService`，**服务完全起不来**。且仍按 Gemini 校验 `GEMINI_API_KEY`，与 Qwen 实现不符 |
| `services/ingestion.service.ts` | 当前只剩 Postgres 版 `ingestDocument`；同文件的 SQLite `ingest`/`update`（约 100 行）被**整段注释**，导致「app.ts 用 SQLite」这条路上**没有入库 service** |
| `services/parsers/markdown-parser.ts` | 能解析 Heading/Paragraph/List，但**没接入主管线**，只有 `test-chunker.ts` 引用 |
| `types/document.types.ts` | 定义了 Table/Image block，但 parser 不产出这两种 |
| `services/rrfusion.service.ts` | 独立的 RRF 纯函数实现，**无人引用**，与 `hybrid-retrieval.service.ts` 内联逻辑重复 |
| `services/in-memory-retrieval.service.ts` | 3 条硬编码语料的演示实现，仍被 `test-real-rag.ts` 使用 |
| `rag.service.ts` | `similarityThreshold = 0.75` 只在字段定义处出现，阈值判断被注释 —— 低相关度会照样进 Prompt |
| Postgres 全链路 | Repository + IngestionService 都写好，**但没接 HTTP**，与 SQLite 是两条并行分支 |
| `package.json` | `main: index.js` 指向不存在的文件；`dev` 跑的是 mock 脚本，不是服务 |

### 2.3 缺失（完全没有）

- 文档上传/管理 API（入库只能靠手跑 `test-*.ts`）
- 会话/多轮对话（每次请求都是单轮）
- 流式输出（`stream: false` 硬编码）
- 超时/重试/限流/并发控制
- 任何鉴权
- 日志与可观测性（只有 `console.log`）
- 配置管理（`process.env` 直接散在各处）
- 建表 SQL / 迁移文件（Postgres 表存在于实例里，但仓库里没有 DDL）
- CI、lint、format、单元测试

---

## 3. 实际验证记录

| 验证项 | 命令 | 结果 |
|---|---|---|
| Mock 端到端 | `npm run dev` | ✅ 跑通，检索/重排/答案均正常打印 |
| HTTP 服务 | `npx tsx src/app.ts` | ❌ `SyntaxError: does not provide an export named 'GeminiEmbeddingService'` |
| 类型检查 | `npx tsc --noEmit` | ❌ **49 errors** |
| 关键词检索 | `npx tsx src/test-keyword-retrieval.ts` | ✅ 返回 2 条，Top1 分数 11 |
| Postgres 连接 | `npx tsx src/test-postgres.ts` | ✅ PostgreSQL 17.12 连通 |
| SQLite 数据 | 查 `data/rag.db` | 9 documents / 26 chunks，向量**全部 768 维** |
| Postgres 数据 | 查实例 | 2 documents / 1002 chunks（`hnsw-test.txt` 1000 条 + 黑风山攻略 2 条） |

---

## 4. 数据现状（影响后续验证）

- **SQLite**：9 个文档里 7 个是 `delete-target-test.txt` / `delete-keep-test.txt` 之类的测试残留，真正有效语料只有「测试差旅制度.txt」。做检索验证时**必须先过滤**。
- **Postgres**：`hnsw-test.txt` 的 1000 条是压测/HNSW 实验数据，会压过真实语料，检索验证要用 `documentId` 过滤。
- 两边向量都是 768 维，与 `QwenEmbeddingService` 一致 —— **这是当前唯一不能动的不变量**。
- 两个库的 `documents` 表结构**不一致**（SQLite: `filename/created_at`；Postgres: `name/created_at/updated_at`），跨库迁移需要转换。

---

## 5. 阻塞项与建议优先级

### P0 — 让服务能起来（1~2 个改动）
1. `app.ts`：`GeminiEmbeddingService` → `QwenEmbeddingService(QWEN_API_KEY, QWEN_BASE_URL)`，环境变量校验同步改成 Qwen。
2. 5 个 `test-*.ts` 的同类引用一并修（`test-embedding` / `test-retrieval` / `test-sqlite-retrieval` / `test-hybrid-retrieval` / `test-real-rag`）。
3. 修完后用 `curl POST /api/chat` 做**第一次真实端到端验证**（当前从未验证过真实链路）。

### P1 — 让链路真正可用
4. 统一 `StoredChunk.embedding` vs `.vector` 的命名，顺带消掉约 20 个类型错误。
5. 统一 SQLite / Postgres 的 `DocumentRecord` 形状，消掉另一批类型错误。
6. 补 SQLite 入库 service（复活注释掉的 `ingest`/`update`，或明确只走 Postgres）。
7. 决定「生产走哪条存储」并写进 AGENTS.md，避免继续双线维护。
8. 恢复相似度阈值判断，避免无相关资料时仍强行生成答案。

### P2 — 产品化
9. 文档入库 API + Markdown 解析接入。
10. 建表 DDL 迁移脚本、超时/重试、结构化日志、基础鉴权。
11. 引入最小测试框架（Vitest）把 21 个手工脚本转成可重复执行的用例。

---

## 6. 风险提示

- **密钥暴露**：`.env` 中是真实可用 Key，仓库无 `.gitignore` 且未 `git init`。在初始化 git 前必须先加 `.gitignore`。
- **两条存储分支长期并存**会持续产生回归成本，建议尽快收敛。
- **49 个类型错误是积压状态**，修一个模块时不要期望「全绿」，要按文件对比错误数。
- **大量注释代码**承载了上次重构的历史（SQLite ingest/update），删除前需确认功能已被新路径覆盖。
