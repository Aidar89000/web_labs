import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [react(), vue()],
  // React и Vue используются также в исходниках соседних лабораторных.
  resolve: { dedupe: ["react", "react-dom", "vue"] },
  server: {
    port: 5175,
    strictPort: true,
    fs: { allow: [".."] },
  },
});
