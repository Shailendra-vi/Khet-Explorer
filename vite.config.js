import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  css: {
    lightningcss: {
      // Features.LightDark (lightningcss 1.33). ArcGIS/Calcite token CSS uses light-dark();
      // Lightning CSS's polyfill breaks it in production builds only (dev looks fine).
      exclude: 1048576,
    },
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: {
    open: true,
  },
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 2000,
  },
});
