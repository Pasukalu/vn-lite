import { memo } from 'react';
import type { AchievementDef } from '@vn-lite/shared';

interface AchievementsPanelProps {
  achievements: Record<string, AchievementDef>; // 来自 script.achievements
  unlockedAchievements: string[]; // 已解锁的成就 id 列表
  onClose: () => void;
}

/**
 * 成就面板
 *
 * 列出所有成就。已解锁的成就显示 🏆、名称与描述；
 * 未解锁的成就显示 🔒，名称根据 hidden 字段决定显示“???”或灰显原名。
 */
function AchievementsPanelImpl({
  achievements,
  unlockedAchievements,
  onClose,
}: AchievementsPanelProps) {
  const achIds = Object.keys(achievements);
  const unlockedSet = new Set(unlockedAchievements);
  const unlockedCount = achIds.filter((id) => unlockedSet.has(id)).length;
  const total = achIds.length;

  return (
    <div className="vn-overlay" onClick={onClose}>
      <div className="vn-panel" onClick={(e) => e.stopPropagation()}>
        <div className="vn-panel-header">
          <span className="vn-panel-title">成就</span>
          <button className="vn-panel-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="ach-list">
          {achIds.length === 0 ? (
            <div className="ach-empty">暂无成就</div>
          ) : (
            achIds.map((id) => {
              const def = achievements[id];
              const unlocked = unlockedSet.has(id);
              const showName = unlocked || !def.hidden;
              return (
                <div
                  key={id}
                  className={`ach-item${unlocked ? '' : ' ach-item-locked'}`}
                >
                  <span className="ach-icon">{unlocked ? '🏆' : '🔒'}</span>
                  <div className="ach-info">
                    <div className="ach-name">{showName ? def.name : '???'}</div>
                    <div className="ach-desc">
                      {unlocked
                        ? def.description
                        : def.hidden
                        ? '隐藏成就，达成后揭晓'
                        : def.description}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="vn-panel-footer">
          {unlockedCount} / {total} 已达成
        </div>
      </div>
    </div>
  );
}

export default memo(AchievementsPanelImpl);
