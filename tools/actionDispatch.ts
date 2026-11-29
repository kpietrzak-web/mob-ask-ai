/**
 * Central action dispatcher — the ONLY place that turns a tool call into an emitted
 * action. A tool gathers data and calls `dispatchAction`; the execution mode
 * (self_execute / confirm / in_app_redirect) is read from `chatActions.config.json` for
 * the active automation level. No tool decides the mode itself.
 *
 * Mechanism (`direct` vs `proposal`) comes from the model (the user's phrasing):
 *   - direct   → run the action now in the resolved mode.
 *   - proposal → emit a card/button; the app runs it (in the resolved mode) only when the
 *                user taps it.
 */
import type { ApiContext } from "./types";
import { MOST_RESTRICTIVE_LEVEL } from "../automationLevels";
import {
  getActionConfig,
  resolveExecutionMode,
  type ActionMechanism,
  type ChatActionEvent,
  type ExecutionMode,
} from "../chatActions";

/** Emits a unified chat action over the current channel (SSE or voice WebSocket). */
export function emitChatAction(ctx: ApiContext, event: Omit<ChatActionEvent, "kind">): void {
  ctx.emit({ kind: "chat_action", ...event });
}

export interface DispatchParams {
  actionId: string;
  /** How the action was triggered. From the model; defaults to 'direct'. */
  mechanism?: ActionMechanism | string;
  /**
   * Default data for the action — the payload to execute (sent to /action/execute on
   * confirm, or carried by an app-executed intent).
   */
  payload?: Record<string, unknown>;
  /**
   * Payload used only for `in_app_redirect` (the pre-filled form shape). Falls back to
   * `payload` when omitted. Lets an action carry a computed execute-payload AND a plain
   * form prefill without conflating them.
   */
  redirectPayload?: Record<string, unknown>;
  /** Proposal/button label + icon (used when mechanism = 'proposal'). */
  label?: string;
  icon?: string;
  /**
   * Builds the summary shown in the confirm bottom sheet (and returned to the model for
   * `confirm`). For server-executed actions this computes amounts WITHOUT writing.
   */
  buildSummary?: () => Promise<unknown> | unknown;
  /**
   * Performs the write for a server-executed `self_execute` (direct) action and returns
   * the outcome shown in the chat. Required when execution='server' and the action may
   * self_execute directly; omitted for app-executed actions.
   */
  serverExecute?: () => Promise<unknown>;
}

function normalizeMechanism(raw: ActionMechanism | string | undefined): ActionMechanism {
  // Back-compat: the old contract used actionType 'suggested' for what is now 'proposal'.
  if (raw === "proposal" || raw === "suggested") return "proposal";

  return "direct";
}

export async function dispatchAction(ctx: ApiContext, params: DispatchParams): Promise<unknown> {
  const cfg = getActionConfig(params.actionId);
  if (!cfg) throw new Error(`[actionDispatch] unknown action '${params.actionId}'`);

  const level = ctx.automationLevel ?? MOST_RESTRICTIVE_LEVEL;
  const executionMode: ExecutionMode = resolveExecutionMode(params.actionId, level);
  const mechanism = normalizeMechanism(params.mechanism);

  // Routing type the app uses: for a redirect, the form/screen emit type; otherwise the
  // action's intent type.
  const type =
    executionMode === "in_app_redirect"
      ? cfg.redirectType ?? cfg.intentType ?? params.actionId
      : cfg.intentType ?? cfg.redirectType ?? params.actionId;

  const emitPayload =
    executionMode === "in_app_redirect" ? params.redirectPayload ?? params.payload : params.payload;

  const base: Omit<ChatActionEvent, "kind"> = {
    mechanism,
    executionMode,
    execution: cfg.execution,
    actionId: params.actionId,
    type,
    payload: emitPayload,
    label: params.label,
    icon: params.icon,
  };

  // A proposal is not executed now — emit a card the user taps to run it later (in the
  // resolved mode). A confirm-mode proposal carries its summary so the bottom sheet can
  // open immediately on tap without another round-trip.
  if (mechanism === "proposal") {
    const summary =
      executionMode === "confirm" && params.buildSummary ? await params.buildSummary() : undefined;
    emitChatAction(ctx, { ...base, summary });

    return { proposed: true, executionMode };
  }

  switch (executionMode) {
    case "self_execute": {
      if (cfg.execution === "server") {
        if (!params.serverExecute) {
          throw new Error(`[actionDispatch] '${params.actionId}' self_execute needs serverExecute`);
        }
        const result = await params.serverExecute();
        emitChatAction(ctx, { ...base, result });

        return result;
      }
      // app-executed: the app runs the intent itself and reports the result.
      emitChatAction(ctx, base);

      return { dispatched: true };
    }
    case "confirm": {
      const summary = params.buildSummary ? await params.buildSummary() : undefined;
      emitChatAction(ctx, { ...base, summary });

      return { awaitingConfirmation: true, summary };
    }
    case "in_app_redirect": {
      emitChatAction(ctx, base);

      return { redirected: true };
    }
  }
}

/**
 * Emits a pure-navigation action (show a screen / open a document). Navigation has no
 * mode choice — it always redirects — so it is not part of the config; this helper keeps
 * the unified contract shape for the app.
 */
export function emitNavigation(
  ctx: ApiContext,
  params: {
    actionId: string;
    type: string;
    payload?: Record<string, unknown>;
    mechanism?: ActionMechanism | string;
    label?: string;
    icon?: string;
  },
): void {
  emitChatAction(ctx, {
    mechanism: normalizeMechanism(params.mechanism),
    executionMode: "in_app_redirect",
    execution: "app",
    actionId: params.actionId,
    type: params.type,
    payload: params.payload,
    label: params.label,
    icon: params.icon,
  });
}
