/**
 * 发布工具：将脚本编码到 URL hash，生成可分享链接。
 *
 * 方案：UTF-8 → Base64URL（无后端，纯前端即可分享）。
 * 分享链接格式：#/p/<base64url>
 */

/** 将脚本字符串编码为 URL 安全的 base64 */
export function encodeScript(script: string): string {
  const bytes = new TextEncoder().encode(script);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 从 base64url 解码回脚本字符串 */
export function decodeScript(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** 生成分享链接 */
export function buildShareURL(script: string): string {
  const encoded = encodeScript(script);
  const base = window.location.origin + window.location.pathname;
  return `${base}#/p/${encoded}`;
}

/** 从当前 URL hash 提取脚本（如果有） */
export function readSharedScript(): string | null {
  const hash = window.location.hash;
  const match = hash.match(/^#\/p\/(.+)$/);
  if (!match) return null;
  try {
    return decodeScript(match[1]);
  } catch {
    return null;
  }
}
