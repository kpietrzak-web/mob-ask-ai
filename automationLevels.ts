/**
 * Assistant automation model — the single source of truth (server side) for how much
 * the AI chat may do on the user's behalf.
 *
 * MUST stay consistent with the app: `scanner/src/devTools/askAi/automation/`
 * (automationLevels.ts + types.ts). The level ids and the action categories are part
 * of the API contract: the app sends the active level id with every chat message
 * (`automationLevel` in the body / `X-Automation-Level` header) and the server
 * enforces the same rules. When you change a level id or a category here, mirror it
 * in the app.
 */

/** Stable identifier of an automation level. Persisted in the app and sent per message. */
export type AutomationLevelId = "more_automation" | "balanced" | "more_control";

/** Category of a chat action. A level declares which categories may run autonomously. */
export type ActionCategory = "basic" | "key";

export interface AutomationLevel {
  id: AutomationLevelId;
  /** Ordering from most automation (0) to most control (highest). */
  order: number;
  /** Short human label (for prompt/debug; the app renders its own localized label). */
  label: string;
  /** One-line description of what the level means. */
  description: string;
  /** Action categories the chat may perform autonomously at this level. */
  autoExecutableCategories: ActionCategory[];
  /** Model instructions injected into the system prompt for this level. */
  instructions: string;
}

/**
 * Ordered list of levels — the one place to edit to add/remove/reorder levels.
 * Adding a level = one entry here (mirror it in the app).
 */
export const AUTOMATION_LEVELS: AutomationLevel[] = [
  {
    id: "more_automation",
    order: 0,
    label: "więcej automatyzacji",
    description:
      "Asystent wykonuje akcje za użytkownika (wystawianie faktur, dodawanie kosztów, zgłaszanie miesiąca do zamknięcia itd.).",
    autoExecutableCategories: ["basic", "key"],
    instructions:
      "POZIOM AUTOMATYZACJI: 'więcej automatyzacji'. Możesz samodzielnie wykonywać WSZYSTKIE akcje —" +
      " podstawowe i kluczowe: wystawianie faktur (create_invoice), dodawanie kontrahentów (create_contractor)," +
      " zgłaszanie miesiąca do zamknięcia (approve_month), księgowanie i cofanie księgowania faktur, wysyłkę" +
      " faktur mailem itd. — zachowując potwierdzenia wymagane przez poszczególne narzędzia (np. create_invoice" +
      " działa dwufazowo i wymaga potwierdzenia przed zapisem).",
  },
  {
    id: "balanced",
    order: 1,
    label: "poziom pośredni",
    description:
      "Asystent sam wykonuje tylko podstawowe akcje (np. wysyłkę faktury mailem); kluczowe akcje przenosi do wypełnionego formularza.",
    autoExecutableCategories: ["basic"],
    instructions:
      "POZIOM AUTOMATYZACJI: 'poziom pośredni'. Możesz samodzielnie wykonywać TYLKO akcje PODSTAWOWE" +
      " (np. wysyłka faktury mailem, wysyłka przypomnienia, pobranie PDF). Akcji KLUCZOWYCH (wystawienie faktury," +
      " dodanie kontrahenta, zgłoszenie miesiąca do zamknięcia, księgowanie/cofnięcie księgowania faktury) NIE" +
      " wykonuj samodzielnie — zamiast tego otwórz w aplikacji wypełniony formularz: dla faktury wywołaj" +
      " open_income_form (actionType='direct') z zebranymi danymi, dla kontrahenta open_contractor_form (direct)," +
      " a dla pozostałych kluczowych akcji otwórz odpowiedni dokument (open_income) i poproś użytkownika o ręczne" +
      " wykonanie.",
  },
  {
    id: "more_control",
    order: 2,
    label: "więcej kontroli",
    description:
      "Asystent nie wykonuje żadnych akcji — nawet podstawowych; zawsze przenosi użytkownika do wypełnionego formularza.",
    autoExecutableCategories: [],
    instructions:
      "POZIOM AUTOMATYZACJI: 'więcej kontroli'. NIE wykonuj samodzielnie ŻADNYCH akcji — nawet podstawowych" +
      " (w tym wysyłki faktury mailem). Dla każdej akcji otwórz w aplikacji wypełniony formularz lub odpowiedni" +
      " ekran (open_income_form / open_contractor_form z actionType='direct', albo open_income) i poproś" +
      " użytkownika o samodzielne dokończenie.",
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

/**
 * Category of each ACTION tool. The single, easy-to-edit place that assigns every
 * chat action a category. Tools NOT listed here are reads / navigation / form-openers
 * and are never gated. Mirrors `ACTION_CATEGORY_BY_INTENT` in the app.
 */
export const ACTION_CATEGORY_BY_TOOL: Record<string, ActionCategory> = {
  // --- key: high-impact actions performed on the user's behalf ---
  create_invoice: "key",             // issue an invoice (backend write)
  create_contractor: "key",          // add a contractor (backend write)
  approve_month: "key",              // submit a month for closing
  mark_invoice_as_accounted: "key",  // book / account an invoice
  unaccount_invoice: "key",          // unbook an invoice
  // --- basic: low-impact actions ---
  send_invoice: "basic",             // email an invoice (backend write)
  send_invoice_reminder: "basic",    // email a payment reminder
  send_invoice_duplicate: "basic",   // email an invoice duplicate
  download_income_pdf: "basic",      // download the invoice PDF
};

/**
 * Tool the model should call instead when an action is blocked by the level — opens a
 * pre-filled form / the relevant document so the user does it manually. `null` = no
 * dedicated form; the model should ask the user to do it manually.
 */
export const TOOL_FORM_REDIRECT: Record<string, string | null> = {
  create_invoice: "open_income_form",
  create_contractor: "open_contractor_form",
  mark_invoice_as_accounted: "open_income",
  unaccount_invoice: "open_income",
  send_invoice: "open_income",
  send_invoice_reminder: "open_income",
  send_invoice_duplicate: "open_income",
  download_income_pdf: "open_income",
  approve_month: null,
};

/** True when the tool may run autonomously at the given level. */
export function isToolAllowed(toolName: string, level: AutomationLevel): boolean {
  const category = ACTION_CATEGORY_BY_TOOL[toolName];
  if (!category) return true; // read / navigation / form-opener — never gated

  return level.autoExecutableCategories.includes(category);
}

export function toolFormRedirect(toolName: string): string | null {
  return TOOL_FORM_REDIRECT[toolName] ?? null;
}
