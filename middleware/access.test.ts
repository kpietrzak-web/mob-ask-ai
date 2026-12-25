/**
 * Run with:  npx tsx --test middleware/access.test.ts
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createTokenValidator } from "./tokenValidation";
import { createConnectionRateLimiter, createSessionRegistry } from "./voiceLimits";

const API = "https://api.example.com/api-mobile/";
const MINUTE = 60_000;

function setup(respond: () => Response | Promise<Response>) {
  const state = { respond, calls: [] as string[], time: 0 };
  const validate = createTokenValidator({
    now: () => state.time,
    fetchFn: (async (url: string) => {
      state.calls.push(url);
      return state.respond();
    }) as unknown as typeof fetch,
  });
  return { state, validate };
}

const ok = () => new Response("{}", { status: 200 });
const invalidToken = () => new Response('{"success":false,"error":"auth.invalid_token"}', { status: 401 });

describe("validateToken", () => {
  it("accepts a valid token and asks the API once for parallel and repeated requests", async () => {
    const { state, validate } = setup(ok);
    assert.deepEqual(await Promise.all([validate("t", API), validate("t", API)]), ["valid", "valid"]);
    assert.equal(await validate("t", API), "valid");
    assert.deepEqual(state.calls, ["https://api.example.com/api-mobile/user-info"]);
  });

  it("rejects a token the API does not know", async () => {
    const { validate } = setup(invalidToken);
    assert.equal(await validate("t", API), "invalid");
  });

  it("rejects a missing or malformed API url without a request", async () => {
    const { state, validate } = setup(ok);
    assert.equal(await validate("t", ""), "invalid");
    assert.equal(await validate("t", "file:///etc/passwd"), "invalid");
    assert.equal(state.calls.length, 0);
  });

  it("does not reject when the API gives no clear answer", async () => {
    const { state, validate } = setup(() => new Response("error code: 1010", { status: 403 }));
    assert.equal(await validate("t", API), "unknown");
    state.respond = () => new Response('{"error":"user.without_any_package"}', { status: 401 });
    assert.equal(await validate("t", API), "unknown");
    state.respond = () => Promise.reject(new Error("timeout"));
    assert.equal(await validate("t", API), "unknown");
  });

  it("answers a returning user from the cache and notices a revoked token in the background", async () => {
    const { state, validate } = setup(ok);
    await validate("t", API);
    state.time = 11 * MINUTE;
    state.respond = invalidToken;
    assert.equal(await validate("t", API), "valid");
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(await validate("t", API), "invalid");
  });
});

describe("voice limits", () => {
  it("limits new connections per key and minute", () => {
    let time = 0;
    const allow = createConnectionRateLimiter(2, () => time);
    assert.deepEqual([allow("a"), allow("a"), allow("a"), allow("b")], [true, true, false, true]);
    time = MINUTE;
    assert.equal(allow("a"), true);
  });

  it("closes the oldest session of the same user only", () => {
    const closed: string[] = [];
    const sessions = createSessionRegistry<string>(2, (s) => closed.push(s));
    sessions.add("u", "1");
    sessions.add("u", "2");
    sessions.add("other", "3");
    sessions.remove("u", "1");
    sessions.add("u", "4");
    assert.deepEqual(closed, []);
    sessions.add("u", "5");
    assert.deepEqual(closed, ["2"]);
  });
});
