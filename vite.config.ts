import { fileURLToPath, URL } from "node:url";
import { playwright } from "vite-plus/test/browser-playwright";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig, lazyPlugins } from "vite-plus";

// Served from https://joshuapark.dev/aperture/ — every asset URL must go through
// Vite (imports or `new URL(..., import.meta.url)`), never a hardcoded "/" path.
export default defineConfig({
  base: "/aperture/",
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  plugins: lazyPlugins(() => [vue(), tailwindcss()]),

  // `heic-decode` carries libheif: 1.5 MB of CommonJS with a megabyte of wasm
  // inlined as base64. Left to be transformed on demand, the first HEIC after a
  // cold `pnpm dev` blocks for over a minute. Pre-bundling moves that to server
  // startup, where esbuild does it once in a moment.
  optimizeDeps: {
    include: ["heic-decode"],
  },

  // Two test projects, no DOM shim. Pure logic runs in node; anything depending on
  // real layout (grid geometry, IntersectionObserver, scrollIntoView) runs in a real
  // Chromium, which CI already installs for Playwright.
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    // Vitest v4 compatibility: keep separate Vite servers for inline projects.
    // Remove when plugins and config hooks can run once for shared projects.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#inline-projects-share-the-vite-server-by-default
    sharedViteServer: false,
    // Reported, not gated. The number worth watching is which *branches* of the
    // fs and preview error handling nothing reaches, and a threshold on the
    // total hides that behind an average.
    coverage: {
      reporter: ["text-summary", "html"],
      include: ["src/**/*.ts", "src/**/*.vue"],
      exclude: [
        "src/components/ui/**", // shadcn-vue's output, vendored
        "src/lib/fs/fixtures.ts", // test-only, and mostly base64
        "src/lib/fs/memory-adapter.ts", // the fake itself
        "src/**/*.test.ts",
        "src/types/**",
        "src/env.d.ts",
      ],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.browser.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "browser",
          include: ["src/**/*.browser.test.ts"],
          browser: {
            locators: {
              // Vitest v4 compatibility: keep partial, case-insensitive locator matching.
              // Remove after updating locators for full, case-sensitive matches.
              // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
              // https://vitest.dev/guide/migration/#locators-are-strict-by-default
              exact: false,
            },
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
