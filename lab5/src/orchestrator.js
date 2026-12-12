import {
  addErrorHandler,
  navigateToUrl,
  registerApplication,
  start,
} from "single-spa";

// В лабораторной №6 canOpen проверяет наличие общей сессии.
export function startMicrofrontends(canOpen = () => true) {
  const domElement = document.getElementById("microfrontend");

  registerApplication({
    name: "react-posts",
    app: () => import("./react-app.jsx"),
    activeWhen: (location) => canOpen() && location.pathname === "/react",
    customProps: { domElement },
  });

  registerApplication({
    name: "vue-posts",
    app: () => import("./vue-app.js"),
    activeWhen: (location) => canOpen() && location.pathname === "/vue",
    customProps: { domElement },
  });

  document.querySelectorAll("nav a").forEach((link) => {
    link.addEventListener("click", navigateToUrl);
  });

  function updateMenu() {
    document.querySelectorAll("nav a").forEach((link) => {
      if (link.pathname === location.pathname) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    const message = document.getElementById("page-message");
    const isAppRoute = ["/react", "/vue"].includes(location.pathname);
    message.hidden = !canOpen() || isAppRoute;
    message.textContent = location.pathname === "/"
      ? "Выберите приложение в меню."
      : "Страница не найдена. Выберите приложение в меню.";
  }

  window.addEventListener("single-spa:routing-event", updateMenu);
  addErrorHandler(() => {
    const message = document.getElementById("page-message");
    message.textContent = "Не удалось открыть приложение. Обновите страницу.";
    message.hidden = false;
  });

  start({ urlRerouteOnly: true });
  updateMenu();
}
