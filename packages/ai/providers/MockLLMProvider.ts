import type {
  AnalyzeImageInput,
  GenerateStructuredInput,
  GenerateStructuredResult,
  GenerateTextInput,
  GenerateTextResult,
  LLMProvider,
} from "./LLMProvider.js";

export type MockStructuredResponse = unknown | (() => unknown | Promise<unknown>);

export type MockLLMProviderOptions = {
  providerName?: string;
  modelName?: string;
  textResponse?: string;
  structuredResponses?: Record<string, MockStructuredResponse>;
  defaultStructuredResponse?: MockStructuredResponse;
};

export class MockLLMProvider implements LLMProvider {
  readonly providerName: string;
  readonly modelName: string;

  private readonly textResponse: string;
  private readonly structuredResponses: Record<string, MockStructuredResponse>;
  private readonly defaultStructuredResponse?: MockStructuredResponse;

  constructor(options: MockLLMProviderOptions = {}) {
    this.providerName = options.providerName ?? "mock";
    this.modelName = options.modelName ?? "mock-health-workflow-v0";
    this.textResponse = options.textResponse ?? "Mock response";
    this.structuredResponses = options.structuredResponses ?? {};
    this.defaultStructuredResponse = options.defaultStructuredResponse;
  }

  async generateText(_input: GenerateTextInput): Promise<GenerateTextResult> {
    return {
      providerName: this.providerName,
      modelName: this.modelName,
      text: this.textResponse,
      rawOutput: { mode: "mock-text" },
    };
  }

  async generateStructured<T>(
    input: GenerateStructuredInput<T>
  ): Promise<GenerateStructuredResult<T>> {
    const response =
      this.structuredResponses[input.schemaName] ?? this.defaultStructuredResponse;

    if (response === undefined) {
      throw new Error(`MockLLMProvider has no structured response for ${input.schemaName}`);
    }

    const output = await resolveMockResponse(response);

    return {
      providerName: this.providerName,
      modelName: this.modelName,
      output: output as T,
      rawOutput: { mode: "mock-structured", schemaName: input.schemaName },
    };
  }

  async analyzeImage<T>(
    input: AnalyzeImageInput<T>
  ): Promise<GenerateStructuredResult<T>> {
    return this.generateStructured<T>(input);
  }
}

async function resolveMockResponse(response: MockStructuredResponse): Promise<unknown> {
  if (typeof response === "function") {
    return response();
  }

  return response;
}
