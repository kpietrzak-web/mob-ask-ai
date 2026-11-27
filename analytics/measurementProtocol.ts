import { config } from "../config";
import { devLog, devWarn } from "../logger";
import type { GaIdentity, GaParams } from "./types";

/**
 * GA4 Measurement Protocol sender for Firebase (app) streams.
 *
 * Firebase streams authenticate with `firebase_app_id` + `api_secret` and
 * identify the device with `app_instance_id` (NOT `client_id`). Both the
 * firebase app id and the app instance id come from the mobile app via request
 * headers; the matching `api_secret` is looked up per flavor from the backend
 * environment (never stored in the repo).
 *
 * Design constraints (see task spec):
 *   - fire-and-forget: must never slow down or break the chat response;
 *   - errors go to logs only;
 *   - no PII, no message content — only categorical business parameters;
 *   - backend events are distinguishable: name is prefixed `ai_` and every
 *     event carries `source: "chat_backend"`.
 */

const MP_ENDPOINT = "https://www.google-analytics.com/mp/collect";
const MP_DEBUG_ENDPOINT = "https://www.google-analytics.com/debug/mp/collect";

/** Prefix that marks an event as originating from the chat backend. */
const EVENT_PREFIX = "ai_";

/** Short timeout — GA must never hold up anything. */
const MP_TIMEOUT_MS = 3000;

function apiSecretFor(firebaseAppId: string): string | undefined {
  return config.ga.secrets[firebaseAppId];
}

/** True when GA sending is on and at least one flavor is configured. */
export function gaEnabled(): boolean {
  return config.ga.enabled && Object.keys(config.ga.secrets).length > 0;
}

/**
 * Fire-and-forget: send ONE business event to GA4. Returns immediately; the
 * network call runs detached and all failures are swallowed into logs.
 */
export function trackGaEvent(identity: GaIdentity, name: string, params: GaParams = {}): void {
  void sendGaEvent(identity, name, params).catch((err) => {
    console.error(`[ga] send failed for 'ai_${name}'`, err);
  });
}

async function sendGaEvent(identity: GaIdentity, name: string, params: GaParams): Promise<void> {
  if (!gaEnabled()) return;

  const firebaseAppId = identity.firebaseAppId ?? "";
  const appInstanceId = identity.appInstanceId ?? "";
  if (!firebaseAppId || !appInstanceId) {
    devWarn(`[ga] skip 'ai_${name}' — missing firebaseAppId/appInstanceId (app too old or headers stripped)`);
    return;
  }

  const apiSecret = apiSecretFor(firebaseAppId);
  if (!apiSecret) {
    devWarn(`[ga] skip 'ai_${name}' — no api_secret configured for firebase app '${firebaseAppId}'`);
    return;
  }

  const body = {
    app_instance_id: appInstanceId,
    ...(identity.userId ? { user_id: identity.userId } : {}),
    // Server-side events have no client engagement signal; a nominal value keeps
    // them from being dropped and lets them show up in realtime/DebugView.
    events: [
      {
        name: EVENT_PREFIX + name,
        params: {
          source: "chat_backend",
          engagement_time_msec: 100,
          ...params,
        },
      },
    ],
  };

  const base = config.ga.debug ? MP_DEBUG_ENDPOINT : MP_ENDPOINT;
  const url = `${base}?firebase_app_id=${encodeURIComponent(firebaseAppId)}&api_secret=${encodeURIComponent(apiSecret)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(MP_TIMEOUT_MS),
  });

  if (config.ga.debug) {
    // DebugView validation endpoint echoes validationMessages (empty array = OK).
    const text = await res.text().catch(() => "");
    devLog(`[ga] debug 'ai_${name}' → ${res.status}: ${text}`);
    return;
  }

  // Production MP returns 204 on accept; 2xx is success, anything else is logged.
  if (!res.ok) {
    console.error(`[ga] MP responded ${res.status} for 'ai_${name}'`);
  } else {
    devLog(`[ga] sent 'ai_${name}'`, params);
  }
}
