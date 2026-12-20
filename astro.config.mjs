// @ts-check
import { defineConfig } from "astro/config"

import react from "@astrojs/react"
import tailwindcss from "@tailwindcss/vite"
import { cspGuard, INLINE_HASHES } from "./src/lib/csp.mjs"

// https://astro.build/config
export default defineConfig({
  integrations: [react(), cspGuard()],
  security: {
    // hashes every inline script and style astro renders, so nothing else can run
    csp: {
      algorithm: "SHA-256",
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      // inline scripts astro doesn't render itself
      scriptDirective: {
        hashes: INLINE_HASHES.scripts,
      },
      // react renders positions and sizes as style attributes, which can't run code
      styleDirective: {
        resources: [{ resource: "'unsafe-inline'", kind: "attribute" }],
        hashes: INLINE_HASHES.styles,
      },
    },
  },
  vite: {
    plugins: [tailwindcss()],
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
    },
  },
})
