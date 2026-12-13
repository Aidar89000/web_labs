import { createHash, randomBytes } from "node:crypto";
import express from "express";
import session from "express-session";

const SESSION_TIME = 60 * 60 * 1000;

export function createApp({ clientId = "", appOrigin = "http://localhost:5176", sessionSecret } = {}) {
  const app = express();
  const origin = new URL(appOrigin).origin;

  app.use(express.json({ limit: "10kb" }));
  app.use(session({
    name: "lab6.sid",
    secret: sessionSecret || randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https:"),
      maxAge: SESSION_TIME,
    },
  }));

  app.use("/api/auth", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("Origin") !== origin) {
      return res.status(403).json({ error: "Недопустимый источник запроса" });
    }
    next();
  });

  app.get("/api/auth/session", (req, res) => {
    const valid = req.session.user && req.session.expiresAt > Date.now();
    res.json({
      user: valid ? req.session.user : null,
      expiresAt: valid ? req.session.expiresAt : null,
      configured: Boolean(clientId),
      loginUrl: origin + "/api/auth/login",
    });
  });

  app.get("/api/auth/login", (req, res, next) => {
    if (!clientId) return res.status(503).json({ error: "Вход через Яндекс не настроен" });
    const verifier = randomBytes(32).toString("base64url");
    const state = randomBytes(24).toString("hex");
    const nextPath = ["/react", "/vue"].includes(req.query.next) ? req.query.next : "/";
    req.session.oauth = { state, verifier, nextPath, expiresAt: Date.now() + 10 * 60 * 1000 };

    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: origin + "/api/auth/callback",
      scope: "login:info login:email",
      force_confirm: "yes",
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    req.session.save((error) => {
      if (error) return next(error);
      res.redirect("https://oauth.yandex.ru/authorize?" + params);
    });
  });

  app.get("/api/auth/callback", async (req, res, next) => {
    const oauth = req.session.oauth;
    if (!oauth || req.query.state !== oauth.state || oauth.expiresAt < Date.now()) {
      return res.redirect(origin + "/?authError=state");
    }
    delete req.session.oauth;
    if (req.query.error) return res.redirect(origin + "/?authError=cancelled");
    if (typeof req.query.code !== "string" || !req.query.code) {
      return res.redirect(origin + "/?authError=provider");
    }

    let profile;
    try {
      const tokenResponse = await fetch("https://oauth.yandex.ru/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: req.query.code,
          client_id: clientId,
          code_verifier: oauth.verifier,
        }),
        signal: AbortSignal.timeout(10000),
      });
      const token = await tokenResponse.json();
      if (!tokenResponse.ok || !token.access_token) throw new Error("Token rejected");
      const profileResponse = await fetch("https://login.yandex.ru/info?format=json", {
        headers: { Authorization: "OAuth " + token.access_token },
        signal: AbortSignal.timeout(10000),
      });
      profile = await profileResponse.json();
      if (!profileResponse.ok || !profile.id || profile.client_id !== clientId) {
        throw new Error("Profile rejected");
      }
    } catch {
      return res.redirect(origin + "/?authError=provider");
    }

    // Токен остаётся на сервере. Браузеру отправляется только cookie сессии.
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.user = {
        id: profile.id,
        name: profile.display_name || profile.real_name || profile.login,
        email: profile.default_email || "",
      };
      req.session.expiresAt = Date.now() + SESSION_TIME;
      req.session.save((error) => {
        if (error) return next(error);
        res.redirect(origin + oauth.nextPath);
      });
    });
  });

  app.post("/api/auth/logout", (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("lab6.sid");
      res.json({ user: null });
    });
  });

  app.use("/api", (req, res) => res.status(404).json({ error: "Адрес API не найден" }));
  app.use((error, req, res, next) => {
    res.status(error.status || 500).json({ error: "Ошибка сервера. Повторите запрос." });
  });
  return app;
}
