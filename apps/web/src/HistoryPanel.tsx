import { memo, useMemo } from 'react';
import type { HistoryEntry } from '@vn-lite/shared';
import { useVirtualList } from './hooks/useVirtualList';

interface HistoryPanelProps {
  history: HistoryEntry[];
  onClose: () => void;
}

/** 单条历史记录高度（px），用于虚拟列表计算 */
const ITEM_HEIGHT = 72;

function HistoryPanelImpl({ history, onClose }: HistoryPanelProps) {
  // 历史记录超过 50 条时启用虚拟列表，否则全量渲染
  const useVirtual = history.length > 50;

  const { visibleItems, containerRef, totalHeight, onScroll } = useVirtualList(
    useMemo(() => (useVirtual ? history : []), [history, useVirtual]),
    { itemHeight: ITEM_HEIGHT, overscan: 5 },
  );

  const renderItem = (entry: HistoryEntry, i: number) => (
    <div key={i} className="history-item" style={useVirtual ? { height: ITEM_HEIGHT } : undefined}>
      {entry.speaker && <span className="history-speaker">{entry.speaker}</span>}
      <span className="history-text">{entry.text}</span>
    </div>
  );

  return (
    <div className="overlay" onClick={onClose}>
      <div className="history-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span>历史记录</span>
          <button className="panel-close" onClick={onClose}>✕</button>
        </div>
        <div className="history-list" style={useVirtual ? { position: 'relative', overflow: 'auto' } : undefined}>
          {history.length === 0 ? (
            <div className="history-empty">暂无历史记录</div>
          ) : useVirtual ? (
            <div style={{ height: totalHeight, position: 'relative' }}>
              <div
                ref={containerRef}
                onScroll={onScroll}
                style={{ height: '100%', overflow: 'auto' }}
              >
                <div style={{ height: totalHeight, position: 'relative' }}>
                  {visibleItems.map(({ index, data }) => (
                    <div
                      key={index}
                      style={{
                        position: 'absolute',
                        top: index * ITEM_HEIGHT,
                        left: 0,
                        right: 0,
                        height: ITEM_HEIGHT,
                      }}
                    >
                      {data.speaker && <span className="history-speaker">{data.speaker}</span>}
                      <span className="history-text">{data.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            history.map((entry, i) => renderItem(entry, i))
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(HistoryPanelImpl);
