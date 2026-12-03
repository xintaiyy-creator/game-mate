import type { Request, Response } from "express";
import type { MultiQueryRAGService } from "../interfaces/multi-query-rag.interface.js";

export class ChatController {
  constructor(private ragService: MultiQueryRAGService) {}

  async chat(req: Request, res: Response): Promise<void> {
    try {
      const { query } = req.body as { query?: string };

      // 参数校验
      if (!query || typeof query !== "string" || !query.trim()) {
        res.status(400).json({
          success: false,
          message: "query 不能为空",
        });
        return;
      }

      // 调用 RAG 核心服务
      const answer = await this.ragService.answer(query.trim());

      // 返回统一 JSON 格式
      res.status(200).json({
        success: true,
        data: {
          query,
          answer,
        },
      });
    } catch (error) {
      console.error("[ChatController] Error:", error);

      res.status(500).json({
        success: false,
        message: "知识库问答服务发生错误",
      });
    }
  }
}
