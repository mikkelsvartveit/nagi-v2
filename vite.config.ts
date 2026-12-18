import { defineConfig } from "vite-plus";

export default defineConfig({
  staged: {
    "apps/web/**/*.{ts,tsx,css,json}": "pnpm --filter @nagi/web check",
  },
  fmt: {
    ignorePatterns: [
      "apps/web/src/routeTree.gen.ts",
      "apps/web/drizzle/meta",
      "packages/api-spec/openapi.json",
    ],
  },
});
