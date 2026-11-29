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

import type { AutomationLevel } from "../automationLevels";

export interface ApiContext {
  apiUrl: string;
  token: string;
  /**
   * Active assistant automation level for this request. Drives execution-mode selection
   * (via `chatActions.config.json`). Optional for paths that don't gate actions (e.g. a
   * voice session that hasn't reported a level) — the dispatcher falls back to the most
   * restrictive level.
   */
  automationLevel?: AutomationLevel;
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
