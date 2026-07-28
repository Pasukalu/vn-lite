import { memo } from 'react';
import type { SceneState } from '@vn-lite/shared';

interface InputDialogProps {
  inputRequest: NonNullable<SceneState['inputRequest']>;
  inputValue: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

function InputDialogImpl({ inputRequest, inputValue, onChange, onSubmit }: InputDialogProps) {
  return (
    <div className="input-overlay">
      <div className="input-dialog">
        <h3>{inputRequest.prompt}</h3>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') onSubmit(); }}
          placeholder={inputRequest.defaultValue || '在此输入...'}
          autoFocus
        />
        {inputRequest.defaultValue && (
          <div className="input-hint">默认值：{inputRequest.defaultValue}</div>
        )}
        <div className="input-buttons">
          <button
            className="input-btn secondary"
            onClick={() => { onChange(inputRequest.defaultValue || ''); onSubmit(); }}
          >
            使用默认
          </button>
          <button
            className="input-btn primary"
            onClick={onSubmit}
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
}

export default memo(InputDialogImpl);
