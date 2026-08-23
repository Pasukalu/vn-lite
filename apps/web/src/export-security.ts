/** Escape untrusted text before interpolating it into exported HTML. */
export function escapeHTML(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function safeNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

export function safeColor(value: unknown): string | null {
  const color = String(value ?? '').trim();
  return /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,32}|(?:rgb|hsl)a?\([0-9.,%\s]+\))$/.test(color)
    ? color
    : null;
}

/** Render only VN Lite's supported rich-text tags after escaping all source HTML. */
export function renderRichText(text: unknown): string {
  if (!text) return '';
  return escapeHTML(text)
    .replace(/\{b\}/g, '<b>').replace(/\{\/b\}/g, '</b>')
    .replace(/\{i\}/g, '<i>').replace(/\{\/i\}/g, '</i>')
    .replace(/\{color=([^}]+)\}/g, (_match, value) => {
      const color = safeColor(value);
      return color ? `<span style="color:${color}">` : '';
    })
    .replace(/\{\/color\}/g, '</span>')
    .replace(/\{size=([^}]+)\}/g, (_match, value) => {
      const size = Number(value);
      return Number.isFinite(size)
        ? `<span style="font-size:${safeNumber(size, 8, 72, 16)}px">`
        : '';
    })
    .replace(/\{\/size\}/g, '</span>')
    .replace(/\{s\}/g, '<span style="animation:screenShake .2s infinite;display:inline-block">')
    .replace(/\{\/s\}/g, '</span>');
}

/** Keep downloaded filenames portable across browsers and operating systems. */
export function safeFilename(value: string): string {
  const cleaned = value
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '_')
    .replace(/^[. ]+/g, '')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 120);
  return cleaned || 'vn-lite-story';
}
