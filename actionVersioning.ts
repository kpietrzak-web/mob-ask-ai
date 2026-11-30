/**
 * Action versioning — controls which tools are exposed to the model
 * based on the app build code reported by the client via X-App-Version.
 *
 * Build codes are integers (e.g. 150063). When no build code is provided
 * the client falls back to FALLBACK_BUILD, enabling only the most basic tools.
 */

/** Latest known production build code — used to detect outdated clients. */
export const LATEST_BUILD = 150067;

/** Minimum build code required to unlock each action tool (0 = always available). */
export const CHAT_ACTIONS_MIN_BUILD: Record<string, number> = {
  // --- data-read tools (available from the beginning) ---
  get_user_info:                0,
  get_contractors:              0,
  get_bank_accounts:            0,
  get_invoices:                 0,
  get_invoice_templates:        0,
  get_invoice_sending_history:  0,
  get_expenses:                 0,
  get_invoices_summary:         0,
  get_statistics:               0,
  get_document_topics:          0,
  get_invoice_sequences:        0,
  get_ksef_statistics:          0,
  get_settings:                 0,
  get_dashboard:                0,
  get_close_month_status:       0,
  get_referral:                 0,
  get_referral_invitations:     0,
  get_tasks:                    0,
  refresh:                      0,

  // --- navigation / UI-opening actions ---
  open_income:                  0,
  show_statistics:              0,
  show_tasks:                   0,
  show_task:                    0,
  show_contractors:             0,
  show_contractor:              0,
  show_sequences:               0,
  show_ksef:                    0,
  submit_bug_report:            0,

  // --- open create-sequence form (requires app to handle SHOW_CREATE_SEQUENCE intent) ---
  // Brand-new intent shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. Always in_app_redirect — the chat only
  // opens the create-sequence form; it never builds the numbering schema itself.
  show_create_sequence:         151000,

  // --- filter actions (requires app to handle SET_FILTERS intent) ---
  set_filters:                  151000,

  // --- task actions (requires app to handle COMPLETE_TASK intent) ---
  complete_task:                151000,

  // --- add bank account (requires app to handle ADD_BANK_ACCOUNT intent) ---
  // Brand-new intent shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. Availability is ALSO gated per-org by
  // the enableAddingBankAccounts feature (featureConfig.ts / X-Enabled-Features header).
  add_bank_account:             151000,

  // --- app language change (requires app to handle CHANGE_LANGUAGE intent) ---
  // Brand-new intent shipped on this feature branch, so gated to the same upcoming
  // release build as the other config-driven app intents (set_filters / complete_task).
  change_language:              151000,

  // --- PIN change (requires app to handle CHANGE_PIN intent; always in_app_redirect) ---
  // Brand-new intent shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. The chat only opens the PIN-change
  // screen — it never accepts or sets an actual PIN value.
  change_pin:                   151000,

  // --- open invoice settings screen (requires app to handle SHOW_INVOICE_SETTINGS intent) ---
  // Brand-new intent shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. Always in_app_redirect — the chat only
  // opens the invoice-settings screen; it never changes a setting value itself.
  show_invoice_settings:        151000,

  // --- open KSeF notification-settings screen (requires app to handle SHOW_KSEF_NOTIFICATION_SETTINGS intent) ---
  // Brand-new intent shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. Always in_app_redirect — the chat only
  // opens the KSeF notification-settings screen; it never changes a notification toggle itself.
  show_ksef_notification_settings: 151000,

  // --- open referral-program screen (requires app to handle SHOW_REFERRAL intent) ---
  // Brand-new intent shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. Always in_app_redirect — the chat only
  // opens the referral screen; it never sends a referral invitation itself.
  show_referral:                151000,

  // --- assistant automation level change (requires app to handle SET_AUTOMATION_LEVEL intent) ---
  // Kept at 0 so it is testable on current dev builds. TODO: before shipping to
  // production, raise to the actual release build that includes the SET_AUTOMATION_LEVEL
  // handler in the app, so older clients are not offered an action they cannot apply.
  set_automation_level:         0,

  // --- "zrób to za mnie" reply button (requires app to handle `send_message` suggested action; ships in build 150068) ---
  suggest_reply:                150068,

  // --- mark invoice as paid (requires app to handle MARK_INCOME_AS_PAID intent) ---
  // Oznaczenie faktury jako OPŁACONEJ (rejestracja płatności) — NIE mylić z zaksięgowaniem.
  // Brand-new chat action shipped on this feature branch, gated to the same upcoming release
  // build as the other config-driven app intents. Always in_app_redirect — the chat only
  // opens the mark-as-paid form; it never records the payment itself.
  mark_invoice_as_paid:         151000,

  // --- issue a similar invoice (requires app to handle ISSUE_SIMILAR_INCOME intent) ---
  // "Wystaw podobną" — tworzy NOWĄ fakturę z wypełnionego formularza (NIE mylić z duplikatem PDF,
  // send_invoice_duplicate). Brand-new intent shipped on this feature branch, gated to the same
  // upcoming release build as the other config-driven app intents. Always in_app_redirect.
  issue_similar_invoice:        151000,

  // --- issue a correction (requires app to handle ISSUE_INCOME_CORRECTION intent) ---
  // Korekta faktury — dokument prawny. Brand-new intent shipped on this feature branch, gated to
  // the same upcoming release build as the other config-driven app intents. Always in_app_redirect —
  // the chat only opens the pre-filled correction form; it never computes or posts a correction.
  create_correction:            151000,

  // --- mutating actions ---
  download_income_pdf:          0,
  mark_invoice_as_accounted:    0,
  unaccount_invoice:            0,
  send_invoice:                 0,
  send_invoice_duplicate:       0,
  send_invoice_reminder:        0,
  edit_income:                  0,
  edit_contractor:              0,
  approve_month:                0,
  // Backend-side writes — emit only existing actions, so available to all builds.
  get_company_by_nip:           0,
  create_contractor:            0,
  create_invoice:               0,
};

/**
 * User-facing features registry.
 * Each entry describes a feature introduced in a given build.
 * Used to inform the model when a user asks about a feature their app lacks.
 */
export const FEATURES_BY_BUILD: Array<{ minBuild: number; name: string; description: string }> = [
  {
    minBuild: 151000,
    name: 'filtrowanie AI',
    description: 'Asystent AI może automatycznie ustawiać filtry na liście faktur i kosztów na podstawie opisu słownego.',
  },
];

/** Build used when client sends no or invalid X-App-Version header. */
export const FALLBACK_BUILD = 0;

/**
 * Parse a build code string to an integer.
 * Returns null for invalid or missing input.
 */
export function parseBuildCode(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const n = parseInt(raw.trim(), 10);
  return isNaN(n) ? null : n;
}

export function isValidBuildCode(raw: string | undefined | null): boolean {
  return parseBuildCode(raw) !== null;
}

/**
 * Returns the set of tool names available for the given build code.
 */
export function getAvailableActions(rawBuild: string | undefined | null): Set<string> {
  const build = parseBuildCode(rawBuild) ?? FALLBACK_BUILD;
  const available = new Set<string>();
  for (const [tool, minBuild] of Object.entries(CHAT_ACTIONS_MIN_BUILD)) {
    if (build >= minBuild) available.add(tool);
  }
  return available;
}

/**
 * Returns list of features the user does not have (their build is too old).
 */
export function getMissingFeatures(userBuild: number): Array<{ name: string; description: string }> {
  return FEATURES_BY_BUILD.filter(f => f.minBuild > userBuild);
}

/**
 * Returns true if the user's build is behind LATEST_BUILD.
 */
export function isOutdated(userBuild: number): boolean {
  return userBuild < LATEST_BUILD;
}
