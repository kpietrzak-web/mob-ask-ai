/**
 * Chat actions — the single source of truth for HOW each AI-chat action is carried out
 * at each automation level.
 *
 * The behaviour of every action is declared once in `chatActions.config.json`:
 * for each automation level it maps the action to one execution mode. ALL mode-selection
 * logic reads from here — there are no scattered, hardcoded per-action decisions anymore.
 *
 * Two orthogonal concepts travel with every action (the unified contract — see
 * `ChatActionEvent`):
 *   - mechanism     — how the action was TRIGGERED: `direct` (the user explicitly asked)
 *                     or `proposal` (the chat proposed it; the user taps to run it). The
 *                     model decides this from the user's phrasing; the config does not.
 *   - executionMode — how the action is CARRIED OUT, chosen from the config by the active
 *                     automation level: `self_execute` | `confirm` | `in_app_redirect`.
 *
 * MUST stay consistent with the app (`scanner/src/devTools/askAi/chatActions/`): the app
 * renders each execution mode (info bubble / confirm bottom sheet / pre-filled form) and,
 * for `confirm`, sends the confirmation back so the server performs the write.
 */
import { readFileSync } from "node:fs";
import { z } from "zod";
import { AUTOMATION_LEVELS, type AutomationLevel, type AutomationLevelId } from "./automationLevels";

/** How an action was triggered. The model decides this from the user's phrasing. */
export type ActionMechanism = "direct" | "proposal";

/** How an action is carried out — chosen from the config by the active automation level. */
export type ExecutionMode = "self_execute" | "confirm" | "in_app_redirect";

export const EXECUTION_MODES: ExecutionMode[] = ["self_execute", "confirm", "in_app_redirect"];

/** Where a `self_execute` / `confirm` action is actually performed. */
export type ActionExecution = "server" | "app";

/** Category kept as metadata (analytics / docs). It no longer drives mode selection. */
export type ActionCategory = "basic" | "key";

export interface ActionConfig {
  /** Human (PL) label for docs and the app summary header. */
  label: string;
  category: ActionCategory;
  /**
   * Who performs the action for `self_execute` / `confirm`:
   *   - `server` — the chat server calls the accounting backend (e.g. create_invoice).
   *   - `app`    — the app runs the action itself via an intent (e.g. ACCEPT_INVOICE).
   */
  execution: ActionExecution;
  /** App intent type the action maps to (null for server-only actions with no app intent). */
  intentType: string | null;
  /** Emit `type` used for `in_app_redirect` (opens a pre-filled form / the document). */
  redirectType: string | null;
  /** Execution mode per automation level. Must cover every level (validated at load). */
  modes: Record<AutomationLevelId, ExecutionMode>;
  /** One-line justification for the chosen modes (shown in the generated doc). */
  rationale: string;
}

export interface ChatActionsConfig {
  version: number;
  levels: AutomationLevelId[];
  actions: Record<string, ActionConfig>;
}

/**
 * The unified action contract emitted to the app over the SSE `action` stream. Replaces
 * the old ad-hoc `{ type, actionType, label, icon, payload }` shape with explicit
 * mechanism + executionMode + canonical actionId.
 */
export interface ChatActionEvent {
  /** Marks this event as a unified chat action (vs the legacy `refresh` event). */
  kind: "chat_action";
  mechanism: ActionMechanism;
  executionMode: ExecutionMode;
  /** Canonical action id — a key of `chatActions.config.json`. */
  actionId: string;
  /** Where the app should route it: the intent type (or the redirect emit type). */
  type: string;
  /** Data for the action (form prefill, ids, or the payload to execute on confirm). */
  payload?: Record<string, unknown>;
  /** `self_execute`: the outcome to show in the chat. */
  result?: unknown;
  /** `confirm`: the computed summary the bottom sheet renders. */
  summary?: unknown;
  /** `proposal`: button/card label + icon. */
  label?: string;
  icon?: string;
}

// --- load + validate -------------------------------------------------------

const levelIds = AUTOMATION_LEVELS.map((l) => l.id) as [AutomationLevelId, ...AutomationLevelId[]];
const levelIdEnum = z.enum(levelIds);
const executionModeEnum = z.enum(["self_execute", "confirm", "in_app_redirect"]);

const actionConfigSchema = z.object({
  label: z.string().min(1),
  category: z.enum(["basic", "key"]),
  execution: z.enum(["server", "app"]),
  intentType: z.string().min(1).nullable(),
  redirectType: z.string().min(1).nullable(),
  // Every level must have an explicit mode — a missing level is a validation error.
  modes: z.object(
    Object.fromEntries(levelIds.map((id) => [id, executionModeEnum])) as Record<
      AutomationLevelId,
      typeof executionModeEnum
    >,
  ),
  rationale: z.string().min(1),
});

const configSchema = z.object({
  version: z.number().int().positive(),
  levels: z.array(levelIdEnum).min(1),
  // At least one action, and each action fully specified (missing entry = error).
  actions: z.record(z.string(), actionConfigSchema).refine((a) => Object.keys(a).length > 0, {
    message: "chatActions.config.json must declare at least one action",
  }),
});

function loadConfig(): ChatActionsConfig {
  const raw = readFileSync(new URL("./chatActions.config.json", import.meta.url), "utf8");
  const parsed = configSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new Error(
      `[chatActions] invalid chatActions.config.json:\n${z.prettifyError(parsed.error)}`,
    );
  }

  // The declared `levels` must exactly match the known automation levels — no more, no less.
  const declared = new Set(parsed.data.levels);
  const known = new Set(levelIds);
  const missing = levelIds.filter((id) => !declared.has(id));
  const extra = parsed.data.levels.filter((id) => !known.has(id));
  if (missing.length || extra.length) {
    throw new Error(
      `[chatActions] config "levels" must match the automation levels exactly.` +
        (missing.length ? ` Missing: ${missing.join(", ")}.` : "") +
        (extra.length ? ` Unknown: ${extra.join(", ")}.` : ""),
    );
  }

  return parsed.data as ChatActionsConfig;
}

export const CHAT_ACTIONS_CONFIG: ChatActionsConfig = loadConfig();

// --- lookups ---------------------------------------------------------------

/** All configured action ids (config keys). */
export const CONFIGURED_ACTION_IDS: string[] = Object.keys(CHAT_ACTIONS_CONFIG.actions);

export function isConfiguredAction(actionId: string): boolean {
  return actionId in CHAT_ACTIONS_CONFIG.actions;
}

export function getActionConfig(actionId: string): ActionConfig | undefined {
  return CHAT_ACTIONS_CONFIG.actions[actionId];
}

/**
 * Resolves the execution mode for an action at a given automation level — the ONE place
 * that decides self_execute vs confirm vs in_app_redirect. Throws for an unknown action
 * so a missing config entry fails loudly instead of silently defaulting.
 */
export function resolveExecutionMode(actionId: string, level: AutomationLevel): ExecutionMode {
  const cfg = getActionConfig(actionId);
  if (!cfg) {
    throw new Error(`[chatActions] no config entry for action '${actionId}'`);
  }

  return cfg.modes[level.id];
}

/**
 * Validates that every action-emitting tool has a config entry and vice versa. Called at
 * startup from `index.ts` so a new action without a config entry (or a stale config entry
 * without a tool) is caught immediately, not at request time.
 */
export function validateActionRegistry(actionToolNames: string[]): void {
  const tools = new Set(actionToolNames);
  const missingConfig = actionToolNames.filter((name) => !isConfiguredAction(name));
  const missingTool = CONFIGURED_ACTION_IDS.filter((id) => !tools.has(id));
  if (missingConfig.length || missingTool.length) {
    throw new Error(
      "[chatActions] config / tool registry out of sync." +
        (missingConfig.length ? ` Tools without a config entry: ${missingConfig.join(", ")}.` : "") +
        (missingTool.length ? ` Config entries without a tool: ${missingTool.join(", ")}.` : ""),
    );
  }
}
