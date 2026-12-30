import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';

// Trocar por 'claude-sonnet-5-6' ou 'claude-haiku-5-5' barateia; o Haiku não aceita `fallbacks`.
export const AI_MODEL = 'claude-opus-5-6';

/** Só no servidor. Pede uma resposta no formato do esquema; lança erro se ela não vier completa. */
export async function askClaude<T extends z.ZodType>({ system, prompt, schema }: { system: string; prompt: string; schema: T }) {
  const client = new Anthropic({ timeout: 120_000, maxRetries: 1 });
  const response = await client.beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16_000,
    system,
    messages: [{ role: 'user', content: prompt }],
    output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw new Error(`Resposta da IA sem uso: ${response.stop_reason}`);
  return {
    output: response.parsed_output as z.infer<T>,
    model: response.model as string,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
