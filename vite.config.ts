import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

const ASSETS_DIR = "dashboard-assets";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  // The marketing site (weblaud-site) serves its files from /assets on the
  // same domain. A separate folder lets nginx send each request to the app
  // that built it (see deploy/nginx.conf). Set for every build environment:
  // the server build also emits files (fonts) that React Router moves into
  // the client folder, and React Router reads the client one for its
  // manifest file.
  build: { assetsDir: ASSETS_DIR },
  environments: {
    client: { build: { assetsDir: ASSETS_DIR } },
    ssr: { build: { assetsDir: ASSETS_DIR } },
  },
  server: {
    // The marketing site's dev server is 5173 and proxies the dashboard
    // paths here, so http://localhost:5173 behaves like production.
    port: 5174,
    strictPort: true,
  },
});
