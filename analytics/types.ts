/**
 * Google Analytics 4 — Measurement Protocol (server-side) types.
 *
 * The chat backend sends a small set of BUSINESS events to the SAME GA4
 * property/stream the mobile app reports to, so manual (in-app) and chat-driven
 * actions can be compared in one place. Events are joined to the app's own
 * events through `app_instance_id` (the Firebase Analytics installation id the
 * app forwards on every chat request).
 */

/** Identity forwarded by the app on each chat request (headers). */
export interface GaIdentity {
  /** Firebase app id (GOOGLE_APP_ID), per flavor. Selects the GA stream + api_secret. */
  firebaseAppId: string | null;
  /** Firebase Analytics app instance id — joins backend events to the app's events. */
  appInstanceId: string | null;
  /** Optional app-level user id. Null today (the app sets no GA user id). */
  userId?: string | null;
}

/** Flat, non-PII event parameters. */
export type GaParams = Record<string, string | number | boolean>;

/** Sends a single named business event to GA. Never throws, never blocks. */
export type GaTrack = (name: string, params?: GaParams) => void;
