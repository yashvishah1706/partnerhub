import { defineConfig } from "vitest/config";
import { createRequire } from "node:module";
// graphql ships CJS and ESM copies; make tests load the same copy graphql-http uses, as Node does at runtime.
const require = createRequire(import.meta.url);
export default defineConfig({
  resolve: { alias: [{ find: /^graphql$/, replacement: require.resolve("graphql") }] },
  test: { testTimeout: 30_000, hookTimeout: 120_000, fileParallelism: false },
});
