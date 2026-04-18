import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte(), tailwindcss()],
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL("./src/lib", import.meta.url)),
      "$app/navigation": fileURLToPath(
        new URL("./src/lib/router.js", import.meta.url),
      ),
      "$app/stores": fileURLToPath(
        new URL("./src/lib/router.js", import.meta.url),
      ),
    },
  },
  server: {
    host: true, // Necessary for Docker mapping
    port: 5173,
    strictPort: true,
    watch: {
      usePolling: true, // Use this if HMR isn't working on Windows/WSL
    },
    proxy: {
      "/api": {
        target: "http://server:3000",
        changeOrigin: true,
      },
    },
  },
});
