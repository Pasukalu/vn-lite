import { memo } from 'react';

interface QuickMenuProps {
  autoMode: boolean;
  skipMode: boolean;
  canBack: boolean;
  onSave: () => void;
  onLoad: () => void;
  onBack: () => void;
  onToggleAuto: () => void;
  onToggleSkip: () => void;
  onHistory: () => void;
  onSettings: () => void;
  onMenu: () => void;
}

function QuickMenuImpl({
  autoMode, skipMode, canBack,
  onSave, onLoad, onBack, onToggleAuto, onToggleSkip, onHistory, onSettings, onMenu,
}: QuickMenuProps) {
  return (
    <div className="quick-menu">
      <button className="qm-btn" onClick={onBack} disabled={!canBack} title="回退">↩</button>
      <button className="qm-btn" onClick={onSave} title="存档">💾</button>
      <button className="qm-btn" onClick={onLoad} title="读档">📂</button>
      <button
        className={`qm-btn ${autoMode ? 'active' : ''}`}
        onClick={onToggleAuto}
        title="自动播放"
      >▶</button>
      <button
        className={`qm-btn ${skipMode ? 'active' : ''}`}
        onClick={onToggleSkip}
        title="跳过"
      >⏭</button>
      <button className="qm-btn" onClick={onHistory} title="历史">📜</button>
      <button className="qm-btn" onClick={onSettings} title="设置">⚙</button>
      <button className="qm-btn" onClick={onMenu} title="主菜单">⌂</button>
    </div>
  );
}

export default memo(QuickMenuImpl);
