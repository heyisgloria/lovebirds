import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => ({
  base: mode === "demo" ? "./" : process.env.LB_BASE || "/lovebirds/",
  plugins: [react(), ...(mode === "demo" ? [viteSingleFile()] : [])],
  build: mode === "demo" ? { outDir: "dist-demo", copyPublicDir: false } : { outDir: "dist" },
}));
