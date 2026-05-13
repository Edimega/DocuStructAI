import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/*.test.ts"],
    environment: "node"
  },
  resolve: {
    alias: {
      "@docustruct/core": new URL("./packages/core/src/index.ts", import.meta.url).pathname,
      "@docustruct/db": new URL("./packages/db/src/index.ts", import.meta.url).pathname,
      "@docustruct/storage": new URL("./packages/storage/src/index.ts", import.meta.url).pathname,
      "@docustruct/ai": new URL("./packages/ai/src/index.ts", import.meta.url).pathname
    }
  }
});
