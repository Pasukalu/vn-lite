import { createElement, type ReactNode } from 'react';

/**
 * 富文本标签渲染器
 *
 * 支持的标签：
 *   {b}加粗{/b}              → <strong>
 *   {i}斜体{/i}              → <em>
 *   {color=#ff0000}红色{/color}  → <span style={{color}}>
 *   {size=20}大字{/size}      → <span style={{fontSize}}>
 *   {s}震动{/s}              → <span className="rt-shake">
 *
 * 同时保留 {var} 变量插值（由引擎预处理，此处不做）。
 */

interface RichSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  size?: number;
  shake?: boolean;
}

/** 解析结果缓存（避免重复解析相同文本） */
const parseCache = new Map<string, RichSegment[]>();
const CACHE_MAX = 200;

/** 解析富文本标签，返回分段数组（带缓存） */
function parseRichText(text: string): RichSegment[] {
  const cached = parseCache.get(text);
  if (cached) return cached;

  const segments: RichSegment[] = [];
  const stack: RichSegment[] = [];
  let current: RichSegment = { text: '' };
  let buffer = '';

  // 标签正则：{b} {/b} {i} {/i} {color=#xxx} {/color} {size=N} {/size} {s} {/s}
  const tagRegex = /\{(\/?)(b|i|s|color|size)(?:=([^\}]+))?\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  function flushBuffer() {
    if (buffer) {
      current.text = buffer;
      segments.push({ ...current });
      buffer = '';
    }
  }

  while ((match = tagRegex.exec(text)) !== null) {
    // 前面的纯文本
    buffer += text.slice(lastIndex, match.index);
    lastIndex = match.index + match[0].length;

    const [, closing, tag, value] = match;

    if (!closing) {
      // 开标签
      flushBuffer();
      stack.push({ ...current });
      if (tag === 'b') current = { ...current, bold: true, text: '' };
      else if (tag === 'i') current = { ...current, italic: true, text: '' };
      else if (tag === 's') current = { ...current, shake: true, text: '' };
      else if (tag === 'color') current = { ...current, color: value, text: '' };
      else if (tag === 'size') current = { ...current, size: parseFloat(value) || 16, text: '' };
    } else {
      // 闭标签
      flushBuffer();
      const prev = stack.pop();
      if (prev) current = { ...prev, text: '' };
    }
  }

  // 剩余文本
  buffer += text.slice(lastIndex);
  flushBuffer();

  // 缓存管理
  if (parseCache.size >= CACHE_MAX) {
    // 清除最早的缓存项
    const firstKey = parseCache.keys().next().value;
    if (firstKey !== undefined) parseCache.delete(firstKey);
  }
  parseCache.set(text, segments);

  return segments;
}

/** 将富文本字符串渲染为 React 节点 */
export function renderRichText(text: string): ReactNode[] {
  const segments = parseRichText(text);
  return segments.map((seg, i) => {
    const style: Record<string, string | number> = {};
    if (seg.bold) style.fontWeight = '700';
    if (seg.italic) style.fontStyle = 'italic';
    if (seg.color) style.color = seg.color;
    if (seg.size) style.fontSize = `${seg.size}px`;

    const className = seg.shake ? 'rt-shake' : undefined;

    if (Object.keys(style).length === 0 && !className) {
      return seg.text;
    }

    return createElement('span', { key: i, style: style || undefined, className }, seg.text);
  });
}

/** React 组件包装 */
export default function RichText({ text }: { text: string }) {
  return <>{renderRichText(text)}</>;
}
