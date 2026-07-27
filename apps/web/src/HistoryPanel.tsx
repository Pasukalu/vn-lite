import type { HistoryEntry } from '@vn-lite/shared';

interface HistoryPanelProps {
  history: HistoryEntry[];
  onClose: () => void;
}

export default function HistoryPanel({ history, onClose }: HistoryPanelProps) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="history-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span>历史记录</span>
          <button className="panel-close" onClick={onClose}>✕</button>
        </div>
        <div className="history-list">
          {history.length === 0 ? (
            <div className="history-empty">暂无历史记录</div>
          ) : (
            history.map((entry, i) => (
              <div key={i} className="history-item">
                {entry.speaker && <span className="history-speaker">{entry.speaker}</span>}
                <span className="history-text">{entry.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
