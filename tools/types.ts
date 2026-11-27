/**
 * Provider-neutral tool schema (JSON Schema for the input).
 * Converted to OpenAI Chat Completions / Realtime formats in `tools/index.ts`.
 */
export interface ToolSchema {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface ApiContext {
  apiUrl: string;
  token: string;
  emit: (event: object) => void;
  /**
   * Sends a business event to GA4 (fire-and-forget). Optional: present on the
   * text-chat path, absent elsewhere (e.g. realtime voice) — always call it
   * with `ctx.track?.(...)`. Name is bare (e.g. "create_contractor"); the
   * sender adds the `ai_` prefix and `source: "chat_backend"`.
   */
  track?: (name: string, params?: Record<string, string | number | boolean>) => void;
}

export interface ToolDefinition {
  schema: ToolSchema;
  execute: (input: Record<string, unknown>, ctx: ApiContext) => Promise<unknown>;
}

export function apiUrl(ctx: ApiContext, path: string): string {
  return `${ctx.apiUrl.replace(/\/$/, "")}${path}`;
}
