import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://cianjur.space",
  // CSP melarang gaya dan font inline, jadi semuanya harus berkas sendiri.
  build: { inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});
