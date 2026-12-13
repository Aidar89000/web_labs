import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import dns from "node:dns";

dns.setDefaultResultOrder("ipv4first");

export default defineConfig({
  plugins: [react(), vue()],
  resolve: { dedupe: ["react", "react-dom", "vue", "single-spa"] },
  server: {
    port: 5176,
    strictPort: true,
    fs: { allow: [".."] },
    proxy: { "/api": "http://127.0.0.1:3000" },
  },
});
