import { memo } from 'react';
import type { SaveSlot } from './useSaveSlots';
import type { TranslateFn } from './i18n';

interface SaveLoadPanelProps {
  mode: 'save' | 'load';
  slots: (SaveSlot | null)[];
  onSelect: (slot: number) => void;
  onDelete: (slot: number) => void;
  onClose: () => void;
  t: TranslateFn;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function SaveLoadPanelImpl({ mode, slots, onSelect, onDelete, onClose, t }: SaveLoadPanelProps) {
  const isEn = t('save.title') === 'Save';
  const slotLabels = [t('save.quick'), '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', t('save.auto')];

  return (
    <div className="overlay" onClick={onClose}>
      <div className="save-load-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span>{mode === 'save' ? t('save.title') : t('save.loadTitle')}</span>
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
                <span className="slot-number">{slotLabels[i]}</span>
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
                  {slot.thumbnail ? (
                    <div className="slot-thumbnail">
                      <img src={slot.thumbnail} alt="thumbnail" />
                    </div>
                  ) : null}
                  <div className="slot-title">{slot.title}</div>
                  <div className="slot-preview">{slot.dialogueText || (isEn ? '(no dialogue)' : '（无台词）')}</div>
                  <div className="slot-time">{formatTime(slot.timestamp)}</div>
                </>
              ) : (
                <div className="slot-empty-text">{t('save.empty')}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(SaveLoadPanelImpl);
