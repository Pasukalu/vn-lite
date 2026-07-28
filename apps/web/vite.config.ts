import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { build as esbuildBuild } from 'esbuild';
import { resolve } from 'path';

/**
 * Vite 插件：在构建/启动时将完整引擎打包为 IIFE 字符串。
 * 导出 HTML 时直接内联这段代码，确保离线 HTML 拥有完整功能。
 */
function vnLiteStandalonePlugin() {
  let standaloneCode = '';

  return {
    name: 'vn-lite-standalone',
    async configResolved() {
      const result = await esbuildBuild({
        entryPoints: [resolve(__dirname, 'src/standalone-entry.ts')],
        bundle: true,
        format: 'iife',
        globalName: '__VNLITE_BUNDLE__',
        write: false,
        target: 'es2020',
        platform: 'browser',
        legalComments: 'none',
      });
      standaloneCode = result.outputFiles[0].text;
    },
    resolveId(id: string) {
      if (id === 'virtual:vn-lite-standalone') return id;
    },
    load(id: string) {
      if (id === 'virtual:vn-lite-standalone') {
        return `export default ${JSON.stringify(standaloneCode)}`;
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), vnLiteStandalonePlugin()],
  server: { port: 5173, host: true },
});
