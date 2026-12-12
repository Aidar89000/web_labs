import { createRoot } from "react-dom/client";
import App from "../../lab3/src/App.jsx";

let root;

// Single-SPA вызывает эти три функции при смене маршрута.
export async function bootstrap() {}

export async function mount({ domElement }) {
  root = createRoot(domElement);
  root.render(<App />);
}

export async function unmount() {
  root.unmount();
  root = null;
}
