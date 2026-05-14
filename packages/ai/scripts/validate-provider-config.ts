import { createLLMProviderFromEnv } from "../index.js";

function main() {
  const mockProvider = createLLMProviderFromEnv({
    env: {
      MEDORA_LLM_PROVIDER: "mock",
    },
  });

  assert(mockProvider.providerName === "mock", "Mock provider should be defaultable");

  const openAIProvider = createLLMProviderFromEnv({
    env: {
      MEDORA_LLM_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
      OPENAI_MODEL: "test-model",
    },
  });

  assert(openAIProvider.providerName === "openai", "OpenAI provider should be env-enabled");
  assert(
    openAIProvider.modelName === "test-model",
    "OpenAI provider should read OPENAI_MODEL"
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        defaultProvider: mockProvider.providerName,
        envProvider: openAIProvider.providerName,
        envModel: openAIProvider.modelName,
      },
      null,
      2
    )
  );
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

main();
