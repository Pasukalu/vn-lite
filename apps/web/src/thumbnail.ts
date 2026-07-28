/**
 * 存档缩略图生成 —— 将当前场景状态渲染为小型 Canvas 图片。
 *
 * 无需 html2canvas 等外部库，直接解析 CSS 渐变并在 Canvas 上重绘。
 * 生成 200×113 的 JPEG data URL，适合存档槽位预览。
 */

import type { SceneState } from '@vn-lite/shared';
import { getBackgroundCSS, getCharacterColor } from './assets';

interface GradientStop {
  color: string;
  position: number; // 0-1
}

/** 解析 CSS linear-gradient 字符串为色标数组 */
function parseGradient(css: string): GradientStop[] {
  const match = css.match(/linear-gradient\(\s*\d+deg\s*,\s*(.+)\s*\)/);
  if (!match) {
    return [
      { color: '#18181f', position: 0 },
      { color: '#2a2540', position: 1 },
    ];
  }

  const stopsStr = match[1];
  const stops: GradientStop[] = [];
  const stopRegex = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))\s+(\d+(?:\.\d+)?)\s*%/g;
  let m: RegExpExecArray | null;
  while ((m = stopRegex.exec(stopsStr)) !== null) {
    stops.push({ color: m[1], position: parseFloat(m[2]) / 100 });
  }

  return stops.length > 0
    ? stops
    : [
        { color: '#18181f', position: 0 },
        { color: '#2a2540', position: 1 },
      ];
}

/**
 * 从场景状态生成缩略图 data URL。
 *
 * @param scene 当前场景状态
 * @param width 缩略图宽度（默认 200px，高度按 16:9 计算）
 * @returns JPEG data URL，或在 Canvas 不可用时返回空字符串
 */
export function captureThumbnail(scene: SceneState, width = 200): string {
  const height = Math.round((width * 9) / 16);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. 绘制背景渐变
  const bgCss = getBackgroundCSS(scene.background);
  const stops = parseGradient(bgCss);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  for (const stop of stops) {
    gradient.addColorStop(stop.position, stop.color);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // 2. 绘制角色指示器（底部彩色圆点）
  if (scene.characters && scene.characters.length > 0) {
    const count = scene.characters.length;
    scene.characters.forEach((c, i) => {
      const x = width / 2 + (i - (count - 1) / 2) * 28;
      const y = height - 38;
      ctx.fillStyle = getCharacterColor(c.id);
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  // 3. 绘制粒子效果指示
  if (scene.particle && scene.particle !== 'none') {
    ctx.fillStyle = 'rgba(168, 154, 217, 0.3)';
    for (let i = 0; i < 15; i++) {
      const x = (i * 37) % width;
      const y = (i * 23) % height;
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. 顶部标题
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = 'bold 10px -apple-system, "PingFang SC", sans-serif';
  const title = scene.title || '';
  ctx.fillText(title.slice(0, 18), 6, 14);

  // 5. 底部台词预览
  if (scene.dialogue?.text || scene.dialogue?.speaker) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '8px -apple-system, "PingFang SC", sans-serif';
    const speaker = scene.dialogue.speaker ? `${scene.dialogue.speaker}: ` : '';
    const text = speaker + (scene.dialogue.text || '');
    const preview = text.length > 28 ? text.slice(0, 28) + '…' : text;
    ctx.fillText(preview, 6, height - 6);
  }

  return canvas.toDataURL('image/jpeg', 0.7);
}
