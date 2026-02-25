/**
 * Context window sizes for popular models.
 */

export interface ModelInfo {
  name: string;
  contextWindow: number;
  provider: string;
}

export const MODELS: Record<string, ModelInfo> = {
  "claude-4-opus": {
    name: "Claude 4 Opus",
    contextWindow: 200_000,
    provider: "Anthropic",
  },
  "claude-4-sonnet": {
    name: "Claude 4 Sonnet",
    contextWindow: 200_000,
    provider: "Anthropic",
  },
  "claude-3.5-sonnet": {
    name: "Claude 3.5 Sonnet",
    contextWindow: 200_000,
    provider: "Anthropic",
  },
  "claude-3-opus": {
    name: "Claude 3 Opus",
    contextWindow: 200_000,
    provider: "Anthropic",
  },
  "gpt-4o": {
    name: "GPT-4o",
    contextWindow: 128_000,
    provider: "OpenAI",
  },
  "gpt-4-turbo": {
    name: "GPT-4 Turbo",
    contextWindow: 128_000,
    provider: "OpenAI",
  },
  "o3": {
    name: "o3",
    contextWindow: 200_000,
    provider: "OpenAI",
  },
  "gemini-2.5-pro": {
    name: "Gemini 2.5 Pro",
    contextWindow: 1_000_000,
    provider: "Google",
  },
  "gemini-1.5-pro": {
    name: "Gemini 1.5 Pro",
    contextWindow: 1_000_000,
    provider: "Google",
  },
  "deepseek-v3": {
    name: "DeepSeek V3",
    contextWindow: 128_000,
    provider: "DeepSeek",
  },
  "kimi-k2.5": {
    name: "Kimi K2.5",
    contextWindow: 256_000,
    provider: "Moonshot",
  },
};

/** Default model used when none is specified */
export const DEFAULT_MODEL = "claude-4-sonnet";

export function getModelInfo(modelId: string): ModelInfo | undefined {
  return MODELS[modelId];
}

export function getContextWindow(modelId: string): number {
  return MODELS[modelId]?.contextWindow ?? 200_000;
}

export function listModels(): ModelInfo[] {
  return Object.values(MODELS);
}
