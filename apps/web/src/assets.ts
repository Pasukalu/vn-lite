/**
 * 内置素材库
 *
 * Phase 1-2 背景只用一个 cafe_night 渐变，立绘用纯文字占位。
 * Phase 3 扩充为一套可用的视觉素材，让作品"看起来像样"。
 *
 * 所有素材均为纯代码生成（CSS 渐变 / SVG），零外部资源依赖。
 */

// ===== 背景素材 =====

export interface BackgroundAsset {
  id: string;
  name: string;
  css: string; // CSS background 值
}

export const BACKGROUNDS: BackgroundAsset[] = [
  {
    id: 'cafe_night',
    name: '雨夜便利店',
    css: 'linear-gradient(180deg, #2a1f3d 0%, #4a2c5a 60%, #6b3a5a 100%)',
  },
  {
    id: 'classroom',
    name: '放学后的教室',
    css: 'linear-gradient(180deg, #f5e6c8 0%, #e8d094 50%, #c9a96e 100%)',
  },
  {
    id: 'starry',
    name: '星空天台',
    css: 'linear-gradient(180deg, #0a0e27 0%, #1a1f4e 40%, #2d3561 100%)',
  },
  {
    id: 'cherry',
    name: '樱花树下',
    css: 'linear-gradient(180deg, #fce4ec 0%, #f8bbd0 40%, #e91e63 100%)',
  },
  {
    id: 'ocean',
    name: '海边黄昏',
    css: 'linear-gradient(180deg, #ff6b6b 0%, #feca57 40%, #48dbfb 100%)',
  },
  {
    id: 'forest',
    name: '晨雾森林',
    css: 'linear-gradient(180deg, #1a3a2e 0%, #2d5a3d 50%, #4a7c59 100%)',
  },
  {
    id: 'hospital',
    name: '医院走廊',
    css: 'linear-gradient(180deg, #e8e8e8 0%, #d0d0d0 50%, #b8b8b8 100%)',
  },
  {
    id: 'dark_room',
    name: '漆黑房间',
    css: 'linear-gradient(180deg, #0d0d0d 0%, #1a1a1a 50%, #0d0d0d 100%)',
  },
];

const BG_MAP: Record<string, string> = Object.fromEntries(
  BACKGROUNDS.map((b) => [b.id, b.css])
);
const DEFAULT_BG_CSS = 'linear-gradient(180deg, #1c1b29 0%, #2a2540 100%)';

/** 根据 bg id 获取 CSS 背景 */
export function getBackgroundCSS(id?: string): string {
  if (!id) return DEFAULT_BG_CSS;
  return BG_MAP[id] ?? DEFAULT_BG_CSS;
}

// ===== 立绘素材（SVG 生成） =====

export interface CharacterAsset {
  id: string;
  name: string;
  colors: { hair: string; outfit: string; skin: string };
}

export const CHARACTERS: CharacterAsset[] = [
  { id: 'girl', name: '少女', colors: { hair: '#ec5b8e', outfit: '#6d5efc', skin: '#fde8d0' } },
  { id: 'boy', name: '少年', colors: { hair: '#3b82f6', outfit: '#10b981', skin: '#fde8d0' } },
  { id: 'teacher', name: '老师', colors: { hair: '#6b7280', outfit: '#1f2937', skin: '#fde8d0' } },
  { id: 'child', name: '小孩', colors: { hair: '#fbbf24', outfit: '#f97316', skin: '#fde8d0' } },
];

const CHAR_MAP: Record<string, CharacterAsset> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c])
);

/** 生成角色 SVG 立绘（根据表情微调） */
export function getCharacterSVG(id: string, expression: string = 'default'): string {
  const asset = CHAR_MAP[id] ?? CHAR_MAP[0];
  const { hair, outfit, skin } = asset.colors;

  // 根据表情调整眼睛和嘴巴
  const eyes = expression === 'sad'
    ? '<circle cx="38" cy="55" r="2" fill="#333"/><circle cx="62" cy="55" r="2" fill="#333"/><path d="M33 62 Q40 60 43 62" stroke="#333" stroke-width="1.5" fill="none"/>'
    : expression === 'smile' || expression === 'happy'
    ? '<path d="M34 53 Q38 50 42 53" stroke="#333" stroke-width="2" fill="none"/><path d="M58 53 Q62 50 66 53" stroke="#333" stroke-width="2" fill="none"/>'
    : '<circle cx="38" cy="54" r="2.5" fill="#333"/><circle cx="62" cy="54" r="2.5" fill="#333"/>';

  const mouth = expression === 'sad'
    ? '<path d="M40 68 Q50 64 60 68" stroke="#333" stroke-width="1.5" fill="none"/>'
    : expression === 'smile' || expression === 'happy'
    ? '<path d="M40 65 Q50 72 60 65" stroke="#333" stroke-width="1.5" fill="none"/>'
    : '<line x1="44" y1="67" x2="56" y2="67" stroke="#333" stroke-width="1.5"/>';

  return `<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">
    <!-- 头发 -->
    <ellipse cx="50" cy="38" rx="28" ry="30" fill="${hair}"/>
    <!-- 脸 -->
    <ellipse cx="50" cy="48" rx="20" ry="24" fill="${skin}"/>
    <!-- 头发前刘海 -->
    <path d="M25 35 Q30 25 50 25 Q70 25 75 35 Q72 38 65 36 Q60 30 50 30 Q40 30 35 36 Q28 38 25 35" fill="${hair}"/>
    <!-- 眼睛 -->
    ${eyes}
    <!-- 嘴 -->
    ${mouth}
    <!-- 脖子 -->
    <rect x="44" y="68" width="12" height="12" fill="${skin}"/>
    <!-- 衣服 -->
    <path d="M30 80 Q50 78 70 80 L75 150 L25 150 Z" fill="${outfit}"/>
    <!-- 衣领 -->
    <path d="M42 80 Q50 85 58 80 L56 90 L44 90 Z" fill="${skin}" opacity="0.3"/>
  </svg>`;
}

/** 获取角色主色调（用于边框等） */
export function getCharacterColor(id: string): string {
  const asset = CHAR_MAP[id];
  return asset?.colors.hair ?? '#6d5efc';
}

// ===== BGM 映射（占位，用 Web Audio 生成的简单音色） =====

export interface BgmAsset {
  id: string;
  name: string;
  mood: string;
}

export const BGMS: BgmAsset[] = [
  { id: 'rain_loops', name: '雨声', mood: '忧郁' },
  { id: 'calm_piano', name: '钢琴·宁静', mood: '平静' },
  { id: 'tense_drum', name: '紧张鼓点', mood: '紧张' },
  { id: 'sad_strings', name: '悲伤弦乐', mood: '悲伤' },
];

// ===== CG 图鉴素材 =====

export interface CGAsset {
  id: string;
  name: string;
  css: string; // CSS background 用于缩略图预览
}

export const CGS: CGAsset[] = [
  { id: 'cg_rain_meet', name: '雨中相遇', css: 'linear-gradient(135deg, #2a1f3d, #6b3a5a, #ec5b8e)' },
  { id: 'cg_blackout', name: '停电瞬间', css: 'linear-gradient(135deg, #0d0d0d, #1a1a2e, #16213e)' },
  { id: 'cg_starry_hands', name: '星空下的手', css: 'linear-gradient(135deg, #0a0e27, #1a1f4e, #fbbf24)' },
  { id: 'cg_lonely_cocoa', name: '孤独的热可可', css: 'linear-gradient(135deg, #2a1f3d, #4a2c5a, #8b6f4a)' },
  { id: 'cg_departure', name: '离去的背影', css: 'linear-gradient(135deg, #2a1f3d, #6b3a5a, #c9a96e)' },
];

const CG_MAP: Record<string, CGAsset> = Object.fromEntries(CGS.map((c) => [c.id, c]));

/** 根据 CG id 获取 CSS 缩略图 */
export function getCGCSS(id?: string): string {
  if (!id) return 'linear-gradient(135deg, #1c1b29, #2a2540)';
  return CG_MAP[id]?.css ?? 'linear-gradient(135deg, #1c1b29, #2a2540)';
}

/** 根据 CG id 获取名称 */
export function getCGName(id: string): string {
  return CG_MAP[id]?.name ?? id;
}

// ===== 图片覆盖层素材（@show/@hide 用） =====

export interface ImageOverlayAsset {
  id: string;
  name: string;
  svg: string;
}

export const IMAGE_OVERLAYS: ImageOverlayAsset[] = [
  {
    id: 'letter',
    name: '信件',
    svg: `<svg viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="160" height="100" rx="4" fill="#f5e6c8" stroke="#c9a96e" stroke-width="2"/><path d="M20 24 L100 70 L180 24" stroke="#c9a96e" stroke-width="2" fill="none"/><text x="100" y="90" text-anchor="middle" fill="#8b6f4a" font-size="12" font-family="serif">致 最重要的你</text></svg>`,
  },
  {
    id: 'phone',
    name: '手机',
    svg: `<svg viewBox="0 0 100 170" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="10" width="70" height="150" rx="10" fill="#1a1a2e" stroke="#6d5efc" stroke-width="2"/><rect x="22" y="22" width="56" height="120" rx="2" fill="#0d0d0d"/><text x="50" y="85" text-anchor="middle" fill="#6d5efc" font-size="10">新消息</text></svg>`,
  },
  {
    id: 'photo',
    name: '照片',
    svg: `<svg viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="10" width="140" height="100" rx="4" fill="#fff" stroke="#ddd" stroke-width="1"/><rect x="20" y="20" width="120" height="70" fill="url(#photoGrad)"/><defs><linearGradient id="photoGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ec5b8e"/><stop offset="100%" stop-color="#6d5efc"/></linearGradient></defs><circle cx="60" cy="50" r="12" fill="#fde8d0"/><rect x="40" y="60" width="80" height="30" rx="4" fill="#10b981"/></svg>`,
  },
];

const OVERLAY_MAP: Record<string, ImageOverlayAsset> = Object.fromEntries(IMAGE_OVERLAYS.map((o) => [o.id, o]));

/** 获取图片覆盖层的 SVG */
export function getImageOverlaySVG(id: string): string | undefined {
  return OVERLAY_MAP[id]?.svg;
}

// ===== 素材库汇总 =====

export const ASSET_LIBRARY = {
  backgrounds: BACKGROUNDS,
  characters: CHARACTERS,
  bgms: BGMS,
  cgs: CGS,
  overlays: IMAGE_OVERLAYS,
};
