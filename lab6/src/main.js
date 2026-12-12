import { triggerAppChange } from "single-spa";
import { startMicrofrontends } from "../../lab5/src/orchestrator.js";
import "../../lab5/src/style.css";

let user = null;
let expiryTimer;
let loginUrl = "/api/auth/login";
const status = document.getElementById("auth-status");
const logoutButton = document.getElementById("logout");
const loginLink = document.getElementById("yandex-login");
const retryButton = document.getElementById("retry");

// Оба микрофронтенда используют одну сессию оркестратора.
startMicrofrontends(() => Boolean(user));

async function request(path, data) {
  const response = await fetch("/api/auth/" + path, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "same-origin",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Ошибка входа");
  return result;
}

async function setSession(session) {
  user = session.user;
  clearTimeout(expiryTimer);
  document.getElementById("login").hidden = Boolean(user);
  document.getElementById("account").hidden = !user;
  document.getElementById("user-name").textContent = user
    ? user.name + (user.email ? ` (${user.email})` : "")
    : "";

  if (user) {
    expiryTimer = setTimeout(async () => {
      await setSession({ user: null });
      status.textContent = "Сессия истекла. Войдите снова.";
    }, Math.max(0, session.expiresAt - Date.now()));
  }

  // После входа/выхода Single-SPA повторно проверит activeWhen.
  await triggerAppChange();
}

function updateLoginLink() {
  loginLink.href = loginUrl + "?next=" + encodeURIComponent(location.pathname);
}
window.addEventListener("single-spa:routing-event", updateLoginLink);
updateLoginLink();

async function init() {
  try {
    const session = await request("session");
    loginUrl = session.loginUrl;
    updateLoginLink();
    await setSession(session);
    loginLink.hidden = !session.configured;
    const url = new URL(location.href);
    const error = url.searchParams.get("authError");
    const messages = {
      state: "Ссылка входа устарела. Попробуйте войти снова.",
      cancelled: "Вход отменён. Можно попробовать ещё раз.",
      provider: "Не удалось войти через Яндекс. Попробуйте снова.",
    };
    status.textContent = !session.configured
      ? "Вход через Яндекс ID пока не настроен."
      : messages[error] || "";
    if (error) {
      url.searchParams.delete("authError");
      history.replaceState(null, "", url);
    }
  } catch (error) {
    status.textContent = "Не удалось проверить вход. " + error.message;
    retryButton.hidden = false;
  }
}

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await request("logout", {});
    await setSession({ user: null });
    status.textContent = "Вы вышли из аккаунта.";
  } catch (error) {
    status.textContent = "Не удалось выйти. " + error.message;
  } finally {
    logoutButton.disabled = false;
  }
});

retryButton.addEventListener("click", () => location.reload());
init();
