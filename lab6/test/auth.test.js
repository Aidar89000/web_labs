import { once } from "node:events";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../server/app.js";

const origin = "http://localhost:5176";
const realFetch = globalThis.fetch;

async function setup(t, clientId = "test-client") {
  const server = createApp({ clientId, appOrigin: origin }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/auth/`;
  return (path, data, cookie, requestOrigin = origin) => realFetch(url + path, {
    method: data ? "POST" : "GET",
    redirect: "manual",
    headers: {
      ...(data ? { "Content-Type": "application/json", Origin: requestOrigin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
}

function cookie(response) {
  return response.headers.get("set-cookie").split(";")[0];
}

async function beginLogin(request, nextPath = "/react") {
  const response = await request("login?next=" + encodeURIComponent(nextPath));
  assert.equal(response.status, 302);
  const url = new URL(response.headers.get("location"));
  assert.equal(url.origin, "https://oauth.yandex.ru");
  assert.equal(url.searchParams.get("redirect_uri"), origin + "/api/auth/callback");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  return { url, cookie: cookie(response), state: url.searchParams.get("state") };
}

function mockYandex(t, login, fail = false, profileClientId = "test-client") {
  return t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "https://oauth.yandex.ru/token") {
      assert.equal(options.body.get("grant_type"), "authorization_code");
      assert.equal(options.body.get("code"), "valid-code");
      assert.equal(options.body.get("client_id"), "test-client");
      assert.equal(options.body.get("client_secret"), null);
      const challenge = createHash("sha256").update(options.body.get("code_verifier")).digest("base64url");
      assert.equal(challenge, login.url.searchParams.get("code_challenge"));
      return Response.json(fail ? { error: "invalid_grant" } : { access_token: "test-token" }, { status: fail ? 400 : 200 });
    }
    assert.equal(url, "https://login.yandex.ru/info?format=json");
    assert.equal(options.headers.Authorization, "OAuth test-token");
    return Response.json({ id: "user-1", login: "test", display_name: "Test", default_email: "test@yandex.ru", client_id: profileClientId });
  });
}

test("Без cookie пользователь не авторизован", async (t) => {
  const request = await setup(t);
  const response = await request("session");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.deepEqual(await response.json(), {
    user: null, expiresAt: null, configured: true, loginUrl: origin + "/api/auth/login",
  });
});

test("Вход Яндекс с PKCE создаёт сессию, выход удаляет её", async (t) => {
  const request = await setup(t);
  const login = await beginLogin(request);
  mockYandex(t, login);
  const callback = await request("callback?code=valid-code&state=" + login.state, null, login.cookie);
  assert.equal(callback.headers.get("location"), origin + "/react");
  const newCookie = cookie(callback);
  assert.notEqual(newCookie, login.cookie);
  assert.match(callback.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(callback.headers.get("set-cookie"), /SameSite=Lax/i);
  const session = await (await request("session", null, newCookie)).json();
  assert.equal(session.user.id, "user-1");
  assert.ok(session.expiresAt > Date.now());
  assert.equal(JSON.stringify(session).includes("test-token"), false);
  assert.equal((await request("logout", {}, newCookie)).status, 200);
  assert.equal((await (await request("session", null, newCookie)).json()).user, null);
  const replay = await request("callback?code=valid-code&state=" + login.state, null, login.cookie);
  assert.equal(replay.headers.get("location"), origin + "/?authError=state");
});

test("Неверный state отклоняется до обращения к Яндексу", async (t) => {
  const request = await setup(t);
  const login = await beginLogin(request);
  const provider = mockYandex(t, login);
  const response = await request("callback?code=valid-code&state=wrong", null, login.cookie);
  assert.equal(response.headers.get("location"), origin + "/?authError=state");
  assert.equal(provider.mock.callCount(), 0);
});

test("Ошибка Яндекса не создаёт авторизованную сессию", async (t) => {
  const request = await setup(t);
  const login = await beginLogin(request);
  mockYandex(t, login, true);
  const response = await request("callback?code=valid-code&state=" + login.state, null, login.cookie);
  assert.equal(response.headers.get("location"), origin + "/?authError=provider");
  assert.equal((await (await request("session", null, login.cookie)).json()).user, null);
});

test("Профиль от другого OAuth-приложения не принимается", async (t) => {
  const request = await setup(t);
  const login = await beginLogin(request);
  mockYandex(t, login, false, "other-client");
  const response = await request("callback?code=valid-code&state=" + login.state, null, login.cookie);
  assert.equal(response.headers.get("location"), origin + "/?authError=provider");
});

test("Отмена входа обрабатывается, внешнее перенаправление запрещено", async (t) => {
  const request = await setup(t);
  const login = await beginLogin(request, "https://other.example");
  mockYandex(t, login);
  const response = await request("callback?code=valid-code&state=" + login.state, null, login.cookie);
  assert.equal(response.headers.get("location"), origin + "/");
  const cancelled = await beginLogin(request);
  const error = await request("callback?error=access_denied&state=" + cancelled.state, null, cancelled.cookie);
  assert.equal(error.headers.get("location"), origin + "/?authError=cancelled");
});

test("Чужой Origin при выходе и отсутствие Client ID", async (t) => {
  const request = await setup(t);
  assert.equal((await request("logout", {}, null, "https://other.example")).status, 403);
  const notConfigured = await setup(t, "");
  assert.equal((await notConfigured("login")).status, 503);
  assert.equal((await (await notConfigured("session")).json()).configured, false);
});
