import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export const frontend = "http://127.0.0.1:3335";
export const backend = "http://127.0.0.1:4506";
export const grace = "10000000-0000-4000-8000-000000000001";
export const riverside = "10000000-0000-4000-8000-000000000002";
export const originalStudy = "69adb123-5bb6-4b01-b8a7-a5a4a197484b";

export async function check(response, expected) {
  assert.equal(response.status, expected, `${new URL(response.url).pathname}: expected ${expected}, got ${response.status}`);
  return response;
}

export function stageRequest(path, init) {
  return fetch(frontend + path, { redirect: "manual", signal: AbortSignal.timeout(10000), ...init });
}

export async function fixtureLogin(username, passwordSuffix) {
  const response = await check(await stageRequest("/api/v1/auth/demo-login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password: "RootedDemo!2026" + passwordSuffix }),
  }), 200);
  const cookie = response.headers.getSetCookie().map(value => value.split(";", 1)[0]).join("; ");
  assert.ok(cookie, "Expected authenticated fixture cookies");
  const session = await check(await stageRequest("/api/v1/auth/session", { headers: { cookie } }), 200);
  const { csrfToken } = await session.json();
  assert.ok(csrfToken, "Expected authenticated fixture CSRF token");
  return {
    request(path, options) {
      return stageRequest(path, { ...options, headers: { cookie, ...options?.headers } });
    },
    async command(path, body, etag, method = "POST") {
      const result = await stageRequest(`/api/v1/churches/${grace}${path}`, {
        method,
        headers: {
          cookie, "content-type": "application/json", "x-csrf-token": csrfToken,
          "idempotency-key": randomUUID(), ...(etag && { "if-match": etag }),
        },
        body: JSON.stringify(body),
      });
      if (!result.ok) {
        const error = await result.json();
        throw new Error(`${path}: ${result.status} ${error.code ?? ""} ${error.message ?? ""}`);
      }
      return result.json();
    },
  };
}
