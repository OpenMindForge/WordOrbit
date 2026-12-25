import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import { resolve } from "node:path";
export default defineConfig(({ mode }) => {
  const root = resolve("frontend");
  const env = loadEnv(mode, process.cwd(), "PORT");
  return {
    root,
    plugins: [
      vue(),
      {
        name: "timeline-route",
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (["/evolution", "/evolution.html"].includes(req.url)) {
              res.writeHead(302, { Location: "/#evolution" });
              return res.end();
            }
            next();
          });
        },
      },
    ],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": "http://127.0.0.1:" + (process.env.PORT || env.PORT || 3210),
      },
    },
    build: {
      outDir: resolve("dist"),
      emptyOutDir: true,
    },
  };
});
