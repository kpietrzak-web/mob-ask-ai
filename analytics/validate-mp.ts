/**
 * Measurement Protocol validation helper (dev tool).
 *
 * Sends a sample `ai_conversation_start` event to the GA4 MP DEBUG endpoint for
 * a given flavor and prints `validationMessages` (empty array = payload OK). Use
 * it to verify a flavor's `GA_MP_CONFIG` entry before relying on live events,
 * and to watch events land in GA DebugView.
 *
 * Usage (from the backend root):
 *   GA_MP_CONFIG='{"<firebase_app_id>":"<api_secret>"}' \
 *   npx tsx analytics/validate-mp.ts <firebase_app_id> [app_instance_id]
 *
 * The app_instance_id must be a 32-char hex string (the real value the app
 * forwards). If omitted, a valid-format placeholder is used so the payload
 * passes format validation; to see the event in DebugView use a real id.
 */

const MP_DEBUG_ENDPOINT = "https://www.google-analytics.com/debug/mp/collect";
const PLACEHOLDER_INSTANCE_ID = "0123456789abcdef0123456789abcdef";

/** Parses GA_MP_CONFIG directly so this tool runs without the full server config. */
function gaSecrets(): Record<string, string> {
  const raw = process.env.GA_MP_CONFIG;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) if (typeof v === "string" && v) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

async function main(): Promise<void> {
  const firebaseAppId = process.argv[2];
  const appInstanceId = process.argv[3] || PLACEHOLDER_INSTANCE_ID;

  if (!firebaseAppId) {
    console.error("Usage: npx tsx analytics/validate-mp.ts <firebase_app_id> [app_instance_id]");
    process.exit(1);
  }

  const apiSecret = gaSecrets()[firebaseAppId];
  if (!apiSecret) {
    console.error(`No api_secret configured for firebase app '${firebaseAppId}'.`);
    console.error("Set GA_MP_CONFIG='{\"<firebase_app_id>\":\"<api_secret>\"}' and retry.");
    process.exit(1);
  }

  const body = {
    app_instance_id: appInstanceId,
    events: [
      {
        name: "ai_conversation_start",
        params: { source: "chat_backend", engagement_time_msec: 100, platform: "validation" },
      },
    ],
  };

  const url = `${MP_DEBUG_ENDPOINT}?firebase_app_id=${encodeURIComponent(firebaseAppId)}&api_secret=${encodeURIComponent(apiSecret)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  console.log(`HTTP ${res.status}`);
  console.log(text);

  try {
    const parsed = JSON.parse(text) as { validationMessages?: unknown[] };
    const messages = parsed.validationMessages ?? [];
    console.log(messages.length === 0 ? "\n✓ Payload OK (no validation messages)." : `\n✗ ${messages.length} validation message(s) — see above.`);
  } catch {
    /* non-JSON response already printed */
  }
}

void main();
