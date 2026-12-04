/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    // @material/material-color-utilities 0.4.0 ships an extensionless import:
    // let Vite transform it instead of Node's ESM loader.
    server: { deps: { inline: ['@material/material-color-utilities'] } },
  },
})
