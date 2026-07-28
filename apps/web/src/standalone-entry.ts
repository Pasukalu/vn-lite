/**
 * 独立播放器入口 —— 用于导出 HTML 时内联的完整引擎代码。
 *
 * 这个文件会被 Vite 插件在构建时用 esbuild 打包成 IIFE，
 * 然后作为字符串内联到导出的 HTML 中，确保导出的 HTML
 * 拥有与在线播放器完全一致的功能。
 */
import { parse } from '@vn-lite/script';
import { Engine } from '@vn-lite/runtime';

(globalThis as any).VNLite = { parse, Engine };
