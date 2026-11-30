/**
 * Per-organization (brand) feature gating for AI-chat actions.
 *
 * WHY THIS EXISTS
 * Some AI-chat actions are only available to part of the organizations/brands that ship
 * the app (white-label). The canonical "which brand has which feature" switch lives in the
 * MOBILE APP's provider configs (`scanner/config/providers/<brand>.json`, e.g.
 * `enableAddingBankAccounts`). The chat backend must NOT offer an action the user's
 * organization does not have.
 *
 * HOW THE BACKEND LEARNS THE ORG'S FEATURES (two layers)
 * 1. PRIMARY (authoritative) — the app advertises its resolved, enabled features on every
 *    request via the `X-Enabled-Features` header (comma-separated flag names, built the same
 *    way as `X-Supported-Languages`). This is robust because the app has already resolved
 *    the active brand/portal + remote-config overrides at runtime — the backend only sees a
 *    Bearer token and the tenant API url, from which it cannot reliably derive the brand.
 * 2. FALLBACK (per-brand defaults mirrored from the app config, below) — used only when the
 *    header is absent AND the brand can be resolved. In practice the backend cannot resolve
 *    the brand from the request (the `X-App-Key` is shared across brands and `X-Api-Url` is a
 *    per-environment host, not a brand), so the fallback resolves to `null` and we fail
 *    CLOSED: a feature is treated as DISABLED unless the header explicitly enables it.
 *
 * Net effect: `add_bank_account` is offered to the model ONLY for organizations whose app
 * advertised `enableAddingBankAccounts`. Everyone else never sees the tool.
 */

/** Feature flags the chat backend gates on. Names mirror the app's provider-config keys. */
export type FeatureFlag = "enableAddingBankAccounts";

export const KNOWN_FEATURE_FLAGS: FeatureFlag[] = ["enableAddingBankAccounts"];

/**
 * Per-brand fallback mirrored from `scanner/config/providers/*.json` (`enableAddingBankAccounts`),
 * keyed by the provider's `value` id. Kept for documentation + defence-in-depth; it is only
 * consulted when the app did not send `X-Enabled-Features` AND the brand is resolvable.
 *
 * Snapshot (2026-11): adding bank accounts is enabled for allegro (275/1000),
 * creditAgricole (290/292/295), pekao (220/225); disabled for pl, millenium, nest, wp,
 * elegance; unset (→ disabled) for bnp, elzab, erste, giglike, morganizer.
 */
export const BRAND_FEATURE_FALLBACK: Record<string, Partial<Record<FeatureFlag, boolean>>> = {
  // enableAddingBankAccounts = true
  "275": { enableAddingBankAccounts: true },  // allegro_dev
  "1000": { enableAddingBankAccounts: true }, // allegro
  "290": { enableAddingBankAccounts: true },  // creditAgricole
  "292": { enableAddingBankAccounts: true },  // creditAgricole_uat
  "295": { enableAddingBankAccounts: true },  // creditAgricole_dev
  "220": { enableAddingBankAccounts: true },  // pekao
  "225": { enableAddingBankAccounts: true },  // pekao_dev
  // enableAddingBankAccounts = false (explicit)
  "3": { enableAddingBankAccounts: false },   // pl
  "103": { enableAddingBankAccounts: false }, // pl_dev / pl_dev_concept / elegance_dev
  "300": { enableAddingBankAccounts: false }, // millenium
  "308": { enableAddingBankAccounts: false }, // millenium_dev
  "4": { enableAddingBankAccounts: false },   // nest
  "315": { enableAddingBankAccounts: false }, // wp_dev
};

/**
 * Parses the `X-Enabled-Features` header into a set of enabled flags. Tolerant of spacing
 * and casing of separators; unknown flag names are ignored. Missing/empty → empty set.
 */
export function parseEnabledFeaturesHeader(raw: string | undefined | null): Set<FeatureFlag> {
  const set = new Set<FeatureFlag>();
  if (!raw) return set;
  for (const part of raw.split(",")) {
    const name = part.trim();
    if ((KNOWN_FEATURE_FLAGS as string[]).includes(name)) set.add(name as FeatureFlag);
  }
  return set;
}

/**
 * Decides whether a feature is available for this request.
 *
 * @param flag              feature flag to check
 * @param enabledFromHeader set parsed from `X-Enabled-Features` (primary, authoritative)
 * @param brandKey          optional resolved brand id (provider `value`) for the fallback
 *
 * Fails CLOSED: returns true only when the header advertises the flag, or (header absent)
 * the brand fallback explicitly enables it. Unknown/unresolved → false.
 */
export function hasFeature(
  flag: FeatureFlag,
  enabledFromHeader: Set<FeatureFlag> | undefined,
  brandKey?: string | null,
): boolean {
  if (enabledFromHeader && enabledFromHeader.has(flag)) return true;
  // Only consult the fallback when the app sent NO feature header at all (older client):
  // an app that sent the header but omitted the flag means the feature is OFF.
  if (!enabledFromHeader || enabledFromHeader.size === 0) {
    if (brandKey && BRAND_FEATURE_FALLBACK[brandKey]?.[flag]) return true;
  }
  return false;
}

/** Feature flags that must be enabled for a given action tool to be offered to the model. */
export const ACTION_REQUIRED_FEATURE: Record<string, FeatureFlag> = {
  add_bank_account: "enableAddingBankAccounts",
};

/**
 * Filters a list of tool names down to those whose required feature is available for this
 * request. Tools without a feature requirement pass through unchanged.
 */
export function filterToolsByFeatures(
  toolNames: string[],
  enabledFromHeader: Set<FeatureFlag> | undefined,
  brandKey?: string | null,
): Set<string> {
  const allowed = new Set<string>();
  for (const name of toolNames) {
    const required = ACTION_REQUIRED_FEATURE[name];
    if (!required || hasFeature(required, enabledFromHeader, brandKey)) allowed.add(name);
  }
  return allowed;
}
