import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  logLevel: 'error', // Suppress warnings, only show errors
  optimizeDeps: {
    // Essentia.js BPM detection loads the browser WEB wasm factory
    // (essentia.js/dist/essentia-wasm.web.js) + the ES core class
    // (essentia.js-core.es.js), with the .wasm binary served via Vite's ?url
    // asset pipeline and fed through locateFile(). The factory file is UMD/CJS
    // (`module.exports = EssentiaWASM`); if it is NOT pre-bundled, Vite serves
    // it raw to the browser, where the `typeof module === 'object'` branch never
    // fires (module/exports are undefined in ESM) → the default export is
    // undefined → "essentia-wasm.web.js did not export a factory" → BPM
    // detection silently falls back to the sub_bass kick proxy. Pre-bundling
    // converts the CJS factory to a proper ESM default export; esbuild does NOT
    // rewrite the `wasmBinaryFile` string literal (only real imports), and
    // locateFile still overrides it, so the ?url wasm path keeps working.
    include: [
      'essentia.js/dist/essentia-wasm.web.js',
      'essentia.js/dist/essentia.js-core.es.js',
    ],
  },
  plugins: [
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
      hmrNotifier: true,
      navigationNotifier: true,
      visualEditAgent: true
    }),
    react(),
  ]
});