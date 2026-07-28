import { memo } from 'react';
import { getCGCSS } from './assets';

interface CGGalleryProps {
  cgDefs: Record<string, string>; // id → name（来自 script.cgs）
  unlockedCGs: string[]; // 已解锁的 CG id 列表
  onClose: () => void;
}

/**
 * CG 图鉴面板
 *
 * 以网格形式展示所有 CG。已解锁的 CG 显示名称与 CSS 渐变缩略图预览，
 * 未解锁的 CG 显示锁定占位符。底部展示解锁进度。
 */
function CGGalleryImpl({ cgDefs, unlockedCGs, onClose }: CGGalleryProps) {
  const cgIds = Object.keys(cgDefs);
  const unlockedSet = new Set(unlockedCGs);
  const unlockedCount = cgIds.filter((id) => unlockedSet.has(id)).length;
  const total = cgIds.length;

  return (
    <div className="vn-overlay" onClick={onClose}>
      <div className="vn-panel" onClick={(e) => e.stopPropagation()}>
        <div className="vn-panel-header">
          <span className="vn-panel-title">CG 图鉴</span>
          <button className="vn-panel-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        <div className="cg-grid">
          {cgIds.length === 0 ? (
            <div className="cg-empty">暂无 CG</div>
          ) : (
            cgIds.map((id) => {
              const unlocked = unlockedSet.has(id);
              return (
                <div
                  key={id}
                  className={`cg-card${unlocked ? '' : ' cg-card-locked'}`}
                >
                  <div
                    className="cg-thumb"
                    style={unlocked ? { background: getCGCSS(id) } : undefined}
                  >
                    {unlocked ? (
                      <span className="cg-thumb-label">{cgDefs[id]}</span>
                    ) : (
                      <>
                        <span className="cg-lock-icon">🔒</span>
                        <span className="cg-lock-placeholder">?</span>
                      </>
                    )}
                  </div>
                  <div className="cg-name">{unlocked ? cgDefs[id] : '???'}</div>
                </div>
              );
            })
          )}
        </div>

        <div className="vn-panel-footer">
          {unlockedCount} / {total} 已解锁
        </div>
      </div>
    </div>
  );
}

export default memo(CGGalleryImpl);
