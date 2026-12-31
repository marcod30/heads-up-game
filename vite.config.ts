import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Fecha y hora UTC, por ejemplo «2026.12.31-1815». Va dentro de la app y en version.json:
// si no coinciden, es que se ha publicado una versión más nueva (ver src/lib/update.ts).
const version = new Date().toISOString().slice(0, 16).replaceAll('-', '.').replace('T', '-').replace(':', '');

// base relativa: funciona igual en la raíz de un dominio que en GitHub Pages (/heads-up-game/)
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    {
      name: 'version-json',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
      },
    },
  ],
});
