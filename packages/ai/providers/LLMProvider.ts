import type { z } from "zod";

export type LLMProviderMetadata = {
  providerName: string;
  modelName: string;
};

export type GenerateTextInput = {
  systemPrompt?: string;
  prompt: string;
  promptVersion: string;
  metadata?: Record<string, unknown>;
};

export type GenerateTextResult = LLMProviderMetadata & {
  text: string;
  rawOutput?: unknown;
};

export type GenerateStructuredInput<T> = {
  schemaName: string;
  schema?: z.ZodType<T>;
  systemPrompt?: string;
  prompt: string;
  promptVersion: string;
  metadata?: Record<string, unknown>;
};

export type GenerateStructuredResult<T> = LLMProviderMetadata & {
  output: T;
  rawOutput?: unknown;
};

export type AnalyzeImageInput<T> = GenerateStructuredInput<T> & {
  imageUrls: string[];
};

export interface LLMProvider {
  readonly providerName: string;
  readonly modelName: string;

  generateText(input: GenerateTextInput): Promise<GenerateTextResult>;

  generateStructured<T>(
    input: GenerateStructuredInput<T>
  ): Promise<GenerateStructuredResult<T>>;

  analyzeImage<T>(input: AnalyzeImageInput<T>): Promise<GenerateStructuredResult<T>>;
}
