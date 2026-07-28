import { memo } from 'react';
import type { AchievementDef } from '@vn-lite/shared';

interface ExtrasMenuProps {
  cgDefs: Record<string, string>;
  unlockedCGs: string[];
  achievements: Record<string, AchievementDef>;
  unlockedAchievements: string[];
  endings: string[]; // 已达成的结局文本列表
  playCount: number;
  totalPlayTime: number; // 单位：秒
  onClose: () => void;
  onOpenCG: () => void;
  onOpenAchievements: () => void;
}

/** 将秒数格式化为 HH:MM */
function formatPlayTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const totalMinutes = Math.floor(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}`;
}

/**
 * 额外内容菜单
 *
 * 提供 CG 图鉴、成就入口，以及结局回顾与游戏统计展示。
 */
function ExtrasMenuImpl({
  cgDefs,
  unlockedCGs,
  achievements,
  unlockedAchievements,
  endings,
  playCount,
  totalPlayTime,
  onClose,
  onOpenCG,
  onOpenAchievements,
}: ExtrasMenuProps) {
  const cgTotal = Object.keys(cgDefs).length;
  const cgUnlocked = unlockedCGs.length;
  const achTotal = Object.keys(achievements).length;
  const achUnlocked = unlockedAchievements.length;

  return (
    <div className="vn-overlay" onClick={onClose}>
      <div className="vn-panel" onClick={(e) => e.stopPropagation()}>
        <div className="vn-panel-header">
          <span className="vn-panel-title">额外内容</span>
          <button className="vn-panel-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="extras-menu">
          <button className="extras-item" onClick={onOpenCG}>
            <span className="extras-item-label">CG 图鉴</span>
            <span className="extras-item-hint">
              {cgUnlocked} / {cgTotal}
            </span>
          </button>

          <button className="extras-item" onClick={onOpenAchievements}>
            <span className="extras-item-label">成就</span>
            <span className="extras-item-hint">
              {achUnlocked} / {achTotal}
            </span>
          </button>

          <div className="extras-section">
            <div className="extras-section-title">结局回顾</div>
            <div className="ending-list">
              {endings.length === 0 ? (
                <div className="ending-empty">暂无</div>
              ) : (
                endings.map((text, i) => (
                  <div key={i} className="ending-item">
                    {text}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="extras-section">
            <div className="extras-section-title">游戏统计</div>
            <div className="stats-grid">
              <div className="stat-item">
                <span className="stat-label">游玩次数</span>
                <span className="stat-value">{playCount}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">总游戏时长</span>
                <span className="stat-value">
                  {formatPlayTime(totalPlayTime)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(ExtrasMenuImpl);
