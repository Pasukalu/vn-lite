/**
 * StageParts.tsx — 从 Player.tsx 提取的 memo 化舞台子组件
 *
 * 核心优化：打字机每 ~40ms 更新 displayedText 导致 Player 全量重渲染，
 * 这些子组件通过 React.memo 隔离，仅在各自依赖的 props 变化时重渲染。
 */
import { memo } from 'react';
import type { CharacterOnStage, ScreenImage, NvlBlock } from '@vn-lite/shared';
import { getCharacterSVG, getCharacterColor, getImageOverlaySVG } from '../assets';
import { renderRichText } from '../RichText';
import type { TranslateFn } from '../i18n';

// ===== 立绘层 =====
interface CharacterLayerProps {
  characters: CharacterOnStage[];
}

export const CharacterLayer = memo(function CharacterLayer({ characters }: CharacterLayerProps) {
  return (
    <div className="characters">
      {characters.map((c) => {
        const transform = c.transform;
        const transformStyle: React.CSSProperties = {};
        if (transform) {
          const parts: string[] = [];
          if (transform.x || transform.y) parts.push(`translate(${transform.x || 0}px, ${transform.y || 0}px)`);
          if (transform.scale) parts.push(`scale(${transform.scale})`);
          if (transform.rotate) parts.push(`rotate(${transform.rotate}deg)`);
          if (parts.length) transformStyle.transform = parts.join(' ');
          if (transform.alpha !== undefined) transformStyle.opacity = transform.alpha;
        }
        return (
          <div
            key={c.id}
            className={`char pos-${c.position} ${c.entering ? 'entering' : ''} char-with-transform`}
            style={{ borderColor: getCharacterColor(c.id), ...transformStyle }}
            dangerouslySetInnerHTML={{ __html: getCharacterSVG(c.id, c.expression) }}
          />
        );
      })}
    </div>
  );
});

// ===== 图片覆盖层 =====
interface ImageOverlaysProps {
  images: ScreenImage[];
}

export const ImageOverlays = memo(function ImageOverlays({ images }: ImageOverlaysProps) {
  if (!images || images.length === 0) return null;
  return (
    <div className="image-overlays">
      {images.map((img) => {
        const svg = getImageOverlaySVG(img.id);
        if (!svg) return null;
        return <div key={img.id} className={`img-overlay pos-${img.position}`} dangerouslySetInnerHTML={{ __html: svg }} />;
      })}
    </div>
  );
});

// ===== 物品栏 =====
interface InventoryBarProps {
  inventory: Record<string, number>;
}

export const InventoryBar = memo(function InventoryBar({ inventory }: InventoryBarProps) {
  if (!inventory || Object.keys(inventory).length === 0) return null;
  return (
    <div className="inventory-bar">
      {Object.entries(inventory).map(([item, count]) => (
        <div key={item} className="inv-item">
          <span>{item}</span>
          {count > 1 && <span className="inv-count">×{count}</span>}
        </div>
      ))}
    </div>
  );
});

// ===== 顶部栏 =====
interface TopBarProps {
  title: string;
  mins: number;
  secs: number;
  steps: number;
  endingsCount: number;
}

export const TopBar = memo(function TopBar({ title, mins, secs, steps, endingsCount }: TopBarProps) {
  return (
    <div className="topbar">
      <div className="topbar-left">
        <a className="back-edit" href="#/" onClick={(e) => e.preventDefault()}>← 菜单</a>
        <span className="title">{title}</span>
      </div>
      <div className="actions">
        <span className="stat-info">{mins}:{secs.toString().padStart(2, '0')} · {steps}步</span>
        {endingsCount > 0 && <span className="stat-info">结局 {endingsCount}</span>}
      </div>
    </div>
  );
});

// ===== 选项列表 =====
interface ChoicesListProps {
  choices: { text: string }[];
  onChoose: (i: number) => void;
}

export const ChoicesList = memo(function ChoicesList({ choices, onChoose }: ChoicesListProps) {
  return (
    <div className="choices">
      {choices.map((opt, i) => (
        <button key={i} className="choice" onClick={(e) => { e.stopPropagation(); onChoose(i); }}>{opt.text}</button>
      ))}
    </div>
  );
});

// ===== NVL 对话框 =====
interface NVLBoxProps {
  nvlBlocks: NvlBlock[];
  isTyping: boolean;
  autoMode: boolean;
  skipMode: boolean;
  t: TranslateFn;
}

export const NVLBox = memo(function NVLBox({ nvlBlocks, isTyping, autoMode, skipMode, t }: NVLBoxProps) {
  return (
    <div className="nvl-box" onClick={(e) => e.stopPropagation()}>
      {nvlBlocks.map((block, i) => (
        <div key={i} className="nvl-line">
          {block.speaker && <span className="nvl-speaker">{block.speaker}: </span>}
          <span className="nvl-text">{renderRichText(block.text)}</span>
        </div>
      ))}
      <div className="prompt">{isTyping ? t('player.clickSkip') : autoMode ? t('player.autoMode') : skipMode ? t('player.skipMode') : t('player.clickContinue')}</div>
    </div>
  );
});

// ===== 限时选项指示器 =====
interface TimedChoiceIndicatorProps {
  seconds: number;
  timedChoiceKey: number;
}

export const TimedChoiceIndicator = memo(function TimedChoiceIndicator({ seconds, timedChoiceKey }: TimedChoiceIndicatorProps) {
  return (
    <>
      <div className="timed-choice-label">⏱ {seconds}秒</div>
      <div className="timed-choice-bar" key={timedChoiceKey}>
        <div className="timed-choice-fill" style={{ animationDuration: `${seconds}s` }} />
      </div>
    </>
  );
});

// ===== 弹窗通知（成就/物品） =====
interface PopupProps {
  icon: string;
  label: string;
  name: string;
}

export const PopupNotification = memo(function PopupNotification({ icon, label, name }: PopupProps) {
  return (
    <div className="achievement-popup">
      <span className="ach-popup-icon">{icon}</span>
      <div className="ach-popup-text">
        <div className="ach-popup-label">{label}</div>
        <div className="ach-popup-name">{name}</div>
      </div>
    </div>
  );
});

// ===== 结局画面 =====
interface EndingScreenProps {
  endingText?: string;
  endingsCount: number;
  mins: number;
  secs: number;
  steps: number;
  t: TranslateFn;
  onRestart: () => void;
  onMenu: () => void;
}

export const EndingScreen = memo(function EndingScreen({
  endingText, endingsCount, mins, secs, steps, t, onRestart, onMenu,
}: EndingScreenProps) {
  return (
    <div className="ending">
      <div className="ending-label">{t('ending.label')}</div>
      {endingText && <div className="ending-text">{endingText}</div>}
      {endingsCount > 1 && <div className="ending-stats">{t('ending.unlocked')} {endingsCount} {t('player.endings')}</div>}
      <div className="ending-playtime">{t('ending.playtime')} {mins}:{secs.toString().padStart(2, '0')} · {steps} {t('player.step')}</div>
      <div className="ending-buttons">
        <button className="ending-btn" onClick={(e) => { e.stopPropagation(); onRestart(); }}>{t('ending.restart')}</button>
        <button className="ending-btn secondary" onClick={(e) => { e.stopPropagation(); onMenu(); }}>{t('ending.menu')}</button>
      </div>
    </div>
  );
});
