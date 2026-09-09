import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

/**
 * Unit tests only.
 *
 * Everything under tests/unit is pure logic with no database and no network:
 * masking, the four-hour window, CSV quoting, merge de-duplication. The
 * journeys that need a real Supabase project live in tests/e2e and run under
 * Playwright instead -- see playwright.config.ts.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // Playwright specs are also .ts and also use `test`; without this exclusion
    // Vitest picks them up and fails on an import it cannot resolve.
    exclude: ["tests/e2e/**", "node_modules/**", ".next/**"]
  }
});
