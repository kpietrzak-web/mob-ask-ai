/**
 * Assistant automation levels — the stable set of levels the user can choose from.
 *
 * A level only identifies HOW MUCH autonomy the user wants; it no longer carries the
 * per-action rules. The mapping (action × level → execution mode) lives entirely in
 * `chatActions.config.json` (see `chatActions.ts`). This file defines the levels, their
 * order and a short human description used in the prompt and the settings slider.
 *
 * MUST stay consistent with the app: `scanner/src/devTools/askAi/automation/`
 * (automationLevels.ts + types.ts). The level ids are part of the API contract — the app
 * sends the active level id with every chat message (`automationLevel` in the body /
 * `X-Automation-Level` header) and the server resolves execution modes from it. When you
 * change a level id here, mirror it in the app and in `chatActions.config.json`.
 */

/** Stable identifier of an automation level. Persisted in the app and sent per message. */
export type AutomationLevelId = "more_automation" | "balanced" | "more_control";

export interface AutomationLevel {
  id: AutomationLevelId;
  /** Ordering from most automation (0) to most control (highest). */
  order: number;
  /** Short human label (for prompt/debug; the app renders its own localized label). */
  label: string;
  /** One-line description of what the level means (shown to the user on request). */
  description: string;
}

/**
 * Ordered list of levels — the one place to edit to add/remove/reorder levels.
 * Adding a level = one entry here (mirror it in the app and in chatActions.config.json).
 */
export const AUTOMATION_LEVELS: AutomationLevel[] = [
  {
    id: "more_automation",
    order: 0,
    label: "więcej automatyzacji",
    description:
      "Asystent wykonuje za użytkownika jak najwięcej akcji samodzielnie; newralgiczne akcje" +
      " (np. wystawienie faktury) i tak proszą o potwierdzenie.",
  },
  {
    id: "balanced",
    order: 1,
    label: "poziom pośredni",
    description:
      "Asystent sam wykonuje proste akcje (np. wysyłkę faktury mailem), a akcje kluczowe" +
      " (wystawienie faktury, dodanie kontrahenta, księgowanie) pokazuje do potwierdzenia.",
  },
  {
    id: "more_control",
    order: 2,
    label: "więcej kontroli",
    description:
      "Asystent nie wykonuje akcji samodzielnie — zawsze przenosi użytkownika do wypełnionego" +
      " formularza lub właściwego ekranu, gdzie użytkownik kończy sam.",
  },
];

/** Level a client starts on when it reports a known value but we need a default. */
export const DEFAULT_AUTOMATION_LEVEL_ID: AutomationLevelId = "more_automation";

/** Safe fallback for a missing/unknown level: the most restrictive known level. */
export const MOST_RESTRICTIVE_LEVEL: AutomationLevel =
  [...AUTOMATION_LEVELS].sort((a, b) => b.order - a.order)[0];

export function getLevelById(id: string | undefined | null): AutomationLevel | undefined {
  return AUTOMATION_LEVELS.find((l) => l.id === id);
}

export function isValidAutomationLevelId(id: string | undefined | null): id is AutomationLevelId {
  return !!getLevelById(id);
}

/**
 * Resolves a (possibly missing/unknown) level sent by the client. Unknown or absent
 * values fall back to the MOST RESTRICTIVE known level (safe default) and flag it so
 * the caller can log a warning (e.g. for older app versions).
 */
export function resolveAutomationLevel(raw: string | undefined | null): {
  level: AutomationLevel;
  wasFallback: boolean;
} {
  const level = getLevelById(raw);
  if (level) return { level, wasFallback: false };

  return { level: MOST_RESTRICTIVE_LEVEL, wasFallback: true };
}
