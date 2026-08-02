import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  logLevel: 'error', // Suppress warnings, only show errors
  optimizeDeps: {
    // Essentia.js BPM detection loads the browser WEB wasm build directly
    // (essentia.js/dist/essentia-wasm.web.js + essentia.js-core.es.js) with the
    // .wasm served via Vite's ?url asset pipeline. We do NOT pre-bundle the
    // emscripten web factory here — pre-bundling rewrites its internal wasm
    // path and breaks locateFile. The dynamic import() in src/lib/bpmDetect.js
    // resolves them on first use; it's awaited so there's no scan race.
    exclude: ['essentia.js'],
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