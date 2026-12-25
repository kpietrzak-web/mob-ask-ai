import { createHash } from "node:crypto";

/**
 * Checks the user's token against the accounting API the app points to (`X-Api-Url`).
 *
 * "unknown" means the API gave no clear answer (outage, timeout, 403 from the CDN, account
 * without a package). Callers let it through, so a real user is never locked out of the chat
 * because of the accounting API.
 */
export type TokenStatus = "valid" | "invalid" | "unknown";

interface CacheEntry {
  status: "valid" | "invalid";
  checkedAt: number;
}

interface ValidatorOptions {
  fetchFn?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
}

const FRESH_MS = 10 * 60 * 1000;
const STALE_MS = 24 * 60 * 60 * 1000;
const INVALID_MS = 60 * 1000;
const MAX_ENTRIES = 10_000;

function userInfoUrl(apiUrl: string): string | null {
  try {
    const url = new URL(apiUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${apiUrl.replace(/\/$/, "")}/user-info`;
  } catch {
    return null;
  }
}

export function createTokenValidator({ fetchFn = fetch, now = Date.now, timeoutMs = 3000 }: ValidatorOptions = {}) {
  const cache = new Map<string, CacheEntry>();
  const inFlight = new Map<string, Promise<TokenStatus>>();

  async function ask(url: string, token: string): Promise<TokenStatus> {
    try {
      const res = await fetchFn(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) {
        void res.body?.cancel().catch(() => {});
        return "valid";
      }
      // The API also answers 401 for unconfirmed accounts and accounts without a package.
      if (res.status === 401 && (await res.text()).includes("auth.invalid_token")) return "invalid";
      return "unknown";
    } catch {
      return "unknown";
    }
  }

  function check(key: string, url: string, token: string): Promise<TokenStatus> {
    const running = inFlight.get(key);
    if (running) return running;

    const request = ask(url, token)
      .then((status) => {
        if (status !== "unknown") {
          cache.delete(key);
          cache.set(key, { status, checkedAt: now() });
          if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
        }
        return status;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, request);
    return request;
  }

  return async function validateToken(token: string, apiUrl: string): Promise<TokenStatus> {
    const url = userInfoUrl(apiUrl);
    if (!token || !url) return "invalid";

    const key = createHash("sha256").update(`${url}\n${token}`).digest("hex");
    const cached = cache.get(key);
    const age = cached ? now() - cached.checkedAt : Infinity;

    if (cached?.status === "invalid" && age < INVALID_MS) return "invalid";
    if (cached?.status === "valid" && age < STALE_MS) {
      // Refresh in the background so that a returning user never waits for the check.
      if (age >= FRESH_MS) void check(key, url, token);
      return "valid";
    }

    return check(key, url, token);
  };
}

export const validateToken = createTokenValidator();
