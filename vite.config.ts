import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { buildInfo } from "./scripts/build-info.mjs";

// Build stamp shown in the app header (src/config/version.ts).
const build = buildInfo();

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(build.version),
    __APP_COMMIT__: JSON.stringify(build.commit),
    __APP_BRANCH__: JSON.stringify(build.branch),
    __APP_DIRTY__: JSON.stringify(build.dirty),
    __APP_BUILT_AT__: JSON.stringify(build.builtAt),
  },
  optimizeDeps: {
    exclude: ["lucide-react"],
  },
  server: {
    port: 4000,
  },
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
