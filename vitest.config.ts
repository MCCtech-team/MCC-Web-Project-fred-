import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Unit tests only.
 *
 * Everything under tests/unit is pure logic with no database and no network:
 * masking, the four-hour window, token forgery, CSV quoting, merge
 * de-duplication. The journeys that need a real Supabase project live in
 * tests/e2e and run under Playwright instead -- see playwright.config.ts.
 *
 * The `@/` alias is spelled out here rather than read from tsconfig by
 * vite-tsconfig-paths, and there is no React plugin. Both pulled in Vite 8,
 * which depends on rolldown, whose OpenHarmony binding publishes a manifest
 * with no version string -- npm's deduper throws `Invalid Version` on it and
 * `npm install` fails for the whole project, including on Vercel. Nothing here
 * renders a component, so neither package was buying anything.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url))
    }
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // Playwright specs are also .ts and also use `test`; without this exclusion
    // Vitest picks them up and fails on an import it cannot resolve.
    exclude: ["tests/e2e/**", "node_modules/**", ".next/**"]
  }
});
