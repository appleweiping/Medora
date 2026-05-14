import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type {
  ResponseInput,
  ResponseInputContent,
} from "openai/resources/responses/responses";
import type { z } from "zod";
import { getStructuredOutputSchema } from "../schemas/index.js";
import type {
  AnalyzeImageInput,
  GenerateStructuredInput,
  GenerateStructuredResult,
  GenerateTextInput,
  GenerateTextResult,
  LLMProvider,
} from "./LLMProvider.js";

export type OpenAIProviderOptions = {
  apiKey?: string;
  modelName?: string;
  baseURL?: string;
  organization?: string;
  project?: string;
};

export class OpenAIProvider implements LLMProvider {
  readonly providerName = "openai";
  readonly modelName: string;

  private readonly client: OpenAI;

  constructor(options: OpenAIProviderOptions = {}) {
    const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
    const modelName = options.modelName ?? process.env.OPENAI_MODEL;

    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is required when MEDORA_LLM_PROVIDER=openai");
    }

    if (!modelName) {
      throw new Error("OPENAI_MODEL is required when MEDORA_LLM_PROVIDER=openai");
    }

    this.modelName = modelName;
    this.client = new OpenAI({
      apiKey,
      baseURL: options.baseURL ?? process.env.OPENAI_BASE_URL,
      organization: options.organization ?? process.env.OPENAI_ORG_ID,
      project: options.project ?? process.env.OPENAI_PROJECT_ID,
    });
  }

  async generateText(input: GenerateTextInput): Promise<GenerateTextResult> {
    const response = await this.client.responses.create({
      model: this.modelName,
      instructions: input.systemPrompt,
      input: input.prompt,
      metadata: buildMetadata(input),
    });

    return {
      providerName: this.providerName,
      modelName: this.modelName,
      text: response.output_text,
      rawOutput: response,
    };
  }

  async generateStructured<T>(
    input: GenerateStructuredInput<T>
  ): Promise<GenerateStructuredResult<T>> {
    const schema = resolveSchema(input);
    const response = await this.client.responses.parse({
      model: this.modelName,
      instructions: input.systemPrompt,
      input: input.prompt,
      text: {
        format: zodTextFormat(schema, input.schemaName),
      },
      metadata: buildMetadata(input),
    });

    return {
      providerName: this.providerName,
      modelName: this.modelName,
      output: parseOutput(response.output_parsed, schema, input.schemaName),
      rawOutput: response,
    };
  }

  async analyzeImage<T>(
    input: AnalyzeImageInput<T>
  ): Promise<GenerateStructuredResult<T>> {
    const schema = resolveSchema(input);
    const responseInput: ResponseInput = [
      {
        role: "user",
        content: [
          { type: "input_text", text: input.prompt },
          ...input.imageUrls.map(
            (imageUrl): ResponseInputContent => ({
              type: "input_image",
              image_url: imageUrl,
              detail: "auto",
            })
          ),
        ],
      },
    ];

    const response = await this.client.responses.parse({
      model: this.modelName,
      instructions: input.systemPrompt,
      input: responseInput,
      text: {
        format: zodTextFormat(schema, input.schemaName),
      },
      metadata: buildMetadata(input),
    });

    return {
      providerName: this.providerName,
      modelName: this.modelName,
      output: parseOutput(response.output_parsed, schema, input.schemaName),
      rawOutput: response,
    };
  }
}

function resolveSchema<T>(input: GenerateStructuredInput<T>): z.ZodType<T> {
  const schema = input.schema ?? getStructuredOutputSchema(input.schemaName);

  if (!schema) {
    throw new Error(`No Zod schema registered for structured output ${input.schemaName}`);
  }

  return schema as z.ZodType<T>;
}

function parseOutput<T>(
  parsedOutput: T | null,
  schema: z.ZodType<T>,
  schemaName: string
): T {
  if (parsedOutput === null) {
    throw new Error(`OpenAI returned no parsed structured output for ${schemaName}`);
  }

  return schema.parse(parsedOutput);
}

function buildMetadata(
  input: GenerateTextInput | GenerateStructuredInput<unknown>
): Record<string, string> {
  return Object.entries({
    ...input.metadata,
    promptVersion: input.promptVersion,
  }).reduce<Record<string, string>>((metadata, [key, value]) => {
    if (value !== undefined) {
      metadata[key] =
        typeof value === "string" ? value : JSON.stringify(value).slice(0, 512);
    }

    return metadata;
  }, {});
}
