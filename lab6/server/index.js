import "dotenv/config";
import express from "express";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const app = createApp({
  clientId: process.env.YANDEX_CLIENT_ID,
  appOrigin: process.env.APP_ORIGIN || "http://localhost:5176",
  sessionSecret: process.env.SESSION_SECRET,
});

// После npm run build тот же сервер может отдавать готовый frontend.
app.use(express.static(fileURLToPath(new URL("../dist", import.meta.url))));
app.get(["/", "/react", "/vue"], (req, res) => {
  res.sendFile(fileURLToPath(new URL("../dist/index.html", import.meta.url)));
});

app.listen(Number(process.env.PORT) || 3000, "127.0.0.1", () => {
  console.log("Сервер аутентификации: http://localhost:" + (process.env.PORT || 3000));
});
