import type { SaveSlot } from './useSaveSlots';

interface SaveLoadPanelProps {
  mode: 'save' | 'load';
  slots: (SaveSlot | null)[];
  onSelect: (slot: number) => void;
  onDelete: (slot: number) => void;
  onClose: () => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const SLOT_LABELS = ['快速', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '自动'];

export default function SaveLoadPanel({ mode, slots, onSelect, onDelete, onClose }: SaveLoadPanelProps) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="save-load-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span>{mode === 'save' ? '存档' : '读档'}</span>
          <button className="panel-close" onClick={onClose}>✕</button>
        </div>
        <div className="slot-grid">
          {slots.map((slot, i) => (
            <div
              key={i}
              className={`slot-card ${!slot ? 'empty' : ''}`}
              onClick={() => onSelect(i)}
            >
              <div className="slot-header">
                <span className="slot-number">{SLOT_LABELS[i]}</span>
                {slot && (
                  <button
                    className="slot-delete"
                    onClick={(e) => { e.stopPropagation(); onDelete(i); }}
                  >
                    ✕
                  </button>
                )}
              </div>
              {slot ? (
                <>
                  <div className="slot-title">{slot.title}</div>
                  <div className="slot-preview">{slot.dialogueText || '（无台词）'}</div>
                  <div className="slot-time">{formatTime(slot.timestamp)}</div>
                </>
              ) : (
                <div className="slot-empty-text">— 空槽位 —</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
