/**
 * 主菜单 / 标题画面
 * Ren'Py 风格的开始界面：开始游戏、读取存档、额外内容、设置
 */
import { memo } from 'react';
import type { GameMetadata } from '@vn-lite/shared';
import type { TranslateFn } from './i18n';

interface MainMenuProps {
  title: string;
  metadata?: GameMetadata;
  hasSave: boolean;
  hasExtras: boolean;
  t: TranslateFn;
  onStart: () => void;
  onLoad: () => void;
  onExtras: () => void;
  onSettings: () => void;
}

function MainMenuImpl({ title, metadata, hasSave, hasExtras, t, onStart, onLoad, onExtras, onSettings }: MainMenuProps) {
  return (
    <div className="main-menu">
      <div className="main-menu-content">
        <h1 className="main-menu-title">{title}</h1>
        {metadata?.description && (
          <p className="main-menu-description">{metadata.description}</p>
        )}
        <p className="main-menu-subtitle">{t('menu.subtitle')}</p>
        <div className="main-menu-buttons">
          <button className="main-menu-btn primary" onClick={onStart}>
            {t('menu.startGame')}
          </button>
          <button className="main-menu-btn" onClick={onLoad} disabled={!hasSave}>
            {t('menu.loadGame')}
          </button>
          <button className="main-menu-btn" onClick={onExtras} disabled={!hasExtras}>
            {t('menu.extras')}
          </button>
          <button className="main-menu-btn" onClick={onSettings}>
            {t('menu.settings')}
          </button>
        </div>
        {metadata && (metadata.author || metadata.version || metadata.tags) && (
          <div className="main-menu-meta">
            {metadata.author && <span className="meta-item">{t('menu.subtitle').includes('Visual') ? 'Author' : '作者'}: {metadata.author}</span>}
            {metadata.version && <span className="meta-item">v{metadata.version}</span>}
            {metadata.year && <span className="meta-item">{metadata.year}</span>}
            {metadata.tags && metadata.tags.length > 0 && (
              <span className="meta-tags">
                {metadata.tags.map(tag => (
                  <span key={tag} className="meta-tag">{tag}</span>
                ))}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="main-menu-footer">{t('menu.footer')}</div>
    </div>
  );
}

export default memo(MainMenuImpl);
