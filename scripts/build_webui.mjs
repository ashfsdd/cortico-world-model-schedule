/**
 * 打包面板前端：src/webui/client.ts → dist/webui.js
 * 用法：npm run build:webui
 *
 * 为什么要打包：面板由 Coo 以 ESM 直接加载，必须是单文件、无裸导入；
 * 类型导入（cortico/web/shared/...）在编译期擦除，不会进产物。
 */
import { build } from 'esbuild';

await build({
  entryPoints: ['src/webui/client.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/webui.js',
  legalComments: 'none',
  logLevel: 'info',
});
