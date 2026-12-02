import "dotenv/config";

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`缺少环境变量 ${name}，请在进程环境或项目根目录 .env 中配置`);
  }
  return value;
}

export function readQwenConfig() {
  return {
    apiKey: requireEnv("QWEN_API_KEY"),
    baseURL: requireEnv("QWEN_BASE_URL"),
  };
}

export function readDeepSeekConfig() {
  return {
    apiKey: requireEnv("DEEPSEEK_API_KEY"),
    baseURL: process.env.DEEPSEEK_BASE_URL?.trim() || undefined,
  };
}
