import { MockLLMProvider, type MockLLMProviderOptions } from "./MockLLMProvider.js";
import { OpenAIProvider, type OpenAIProviderOptions } from "./OpenAIProvider.js";
import type { LLMProvider } from "./LLMProvider.js";

export type LLMProviderName = "mock" | "openai";

export type CreateLLMProviderOptions = {
  providerName?: string;
  env?: NodeJS.ProcessEnv;
  mock?: MockLLMProviderOptions;
  openai?: OpenAIProviderOptions;
};

export function createLLMProviderFromEnv(
  options: CreateLLMProviderOptions = {}
): LLMProvider {
  const env = options.env ?? process.env;
  const providerName = (
    options.providerName ??
    env.MEDORA_LLM_PROVIDER ??
    env.LLM_PROVIDER ??
    "mock"
  ).toLowerCase();

  if (providerName === "mock") {
    return new MockLLMProvider(options.mock);
  }

  if (providerName === "openai") {
    return new OpenAIProvider({
      apiKey: options.openai?.apiKey ?? env.OPENAI_API_KEY,
      modelName: options.openai?.modelName ?? env.OPENAI_MODEL,
      baseURL: options.openai?.baseURL ?? env.OPENAI_BASE_URL,
      organization: options.openai?.organization ?? env.OPENAI_ORG_ID,
      project: options.openai?.project ?? env.OPENAI_PROJECT_ID,
    });
  }

  throw new Error(`Unsupported LLM provider "${providerName}"`);
}
