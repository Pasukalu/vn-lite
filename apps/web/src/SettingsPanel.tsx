import type { GameSettings } from '@vn-lite/shared';

interface SettingsPanelProps {
  settings: GameSettings;
  onUpdate: (key: keyof GameSettings, value: number | boolean) => void;
  onReset: () => void;
  onClose: () => void;
}

export default function SettingsPanel({ settings, onUpdate, onReset, onClose }: SettingsPanelProps) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span>设置</span>
          <button className="panel-close" onClick={onClose}>✕</button>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">文本</div>
          <div className="setting-row">
            <span className="setting-label">打字速度</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={100 - settings.textSpeed}
              onChange={(e) => onUpdate('textSpeed', 100 - parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.textSpeed}ms</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">自动播放间隔</span>
            <input
              type="range" className="setting-slider" min="500" max="8000" step="500"
              value={settings.autoSpeed}
              onChange={(e) => onUpdate('autoSpeed', parseInt(e.target.value))}
            />
            <span className="setting-value">{(settings.autoSpeed / 1000).toFixed(1)}s</span>
          </div>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">音量</div>
          <div className="setting-row">
            <span className="setting-label">BGM</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={settings.bgmVolume}
              onChange={(e) => onUpdate('bgmVolume', parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.bgmVolume}%</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">音效</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={settings.sfxVolume}
              onChange={(e) => onUpdate('sfxVolume', parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.sfxVolume}%</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">语音</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={settings.voiceVolume}
              onChange={(e) => onUpdate('voiceVolume', parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.voiceVolume}%</span>
          </div>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">显示</div>
          <div className="setting-row">
            <span className="setting-label">全屏</span>
            <button
              className={`toggle-btn ${settings.fullscreen ? 'on' : ''}`}
              onClick={() => onUpdate('fullscreen', !settings.fullscreen)}
            >
              {settings.fullscreen ? '开启' : '关闭'}
            </button>
          </div>
          <div className="setting-row">
            <span className="setting-label">跳过已读文本</span>
            <button
              className={`toggle-btn ${settings.skipReadText ? 'on' : ''}`}
              onClick={() => onUpdate('skipReadText', !settings.skipReadText)}
            >
              {settings.skipReadText ? '开启' : '关闭'}
            </button>
          </div>
        </div>

        <button className="setting-reset" onClick={onReset}>恢复默认</button>
      </div>
    </div>
  );
}
