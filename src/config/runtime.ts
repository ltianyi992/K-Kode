import { RuntimeConfig } from "../core/types.js";
import { APP_NAME } from "../core/meta.js";

const DEFAULT_API_BASE_URL = "https://api.moonshot.ai/v1";
const DEFAULT_MODEL = "kimi-k2.5";
const DEFAULT_SESSION_DIR = ".kk/sessions";
const DEFAULT_SHELL = "powershell.exe";

export function loadRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const provider = env.KK_PROVIDER?.trim() === "mock" ? "mock" : "moonshot";
  const apiKey = env.MOONSHOT_API_KEY?.trim();
  if (provider !== "mock" && !apiKey) {
    throw new Error("Missing MOONSHOT_API_KEY. Set the env var before starting kk.");
  }

  return {
    appName: APP_NAME,
    provider,
    apiKey: apiKey || "mock-api-key",
    apiBaseUrl: env.KK_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL,
    defaultModel: env.KK_MODEL?.trim() || DEFAULT_MODEL,
    sessionDirName: env.KK_SESSION_DIR?.trim() || DEFAULT_SESSION_DIR,
    shell: env.KK_SHELL?.trim() || DEFAULT_SHELL,
    autoApprove: env.KK_AUTO_APPROVE?.trim() === "1",
    systemPromptOverride: env.KK_SYSTEM_PROMPT?.trim() || undefined,
  };
}
