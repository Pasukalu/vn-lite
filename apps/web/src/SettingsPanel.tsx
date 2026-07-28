import { memo } from 'react';
import type { GameSettings, Language } from '@vn-lite/shared';
import type { TranslateFn } from './i18n';

interface SettingsPanelProps {
  settings: GameSettings;
  onUpdate: (key: keyof GameSettings, value: number | boolean | string) => void;
  onReset: () => void;
  onClose: () => void;
  t: TranslateFn;
}

function SettingsPanelImpl({ settings, onUpdate, onReset, onClose, t }: SettingsPanelProps) {
  const isEn = settings.language === 'en';
  return (
    <div className="overlay" onClick={onClose}>
      <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <span>{t('settings.title')}</span>
          <button className="panel-close" onClick={onClose}>✕</button>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">{isEn ? 'Language' : '语言'}</div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.language')}</span>
            <select
              className="setting-select"
              value={settings.language}
              onChange={(e) => onUpdate('language', e.target.value)}
            >
              <option value="zh-CN">中文</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">{isEn ? 'Text' : '文本'}</div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.textSpeed')}</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={100 - settings.textSpeed}
              onChange={(e) => onUpdate('textSpeed', 100 - parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.textSpeed}ms</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.autoSpeed')}</span>
            <input
              type="range" className="setting-slider" min="500" max="8000" step="500"
              value={settings.autoSpeed}
              onChange={(e) => onUpdate('autoSpeed', parseInt(e.target.value))}
            />
            <span className="setting-value">{(settings.autoSpeed / 1000).toFixed(1)}s</span>
          </div>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">{isEn ? 'Audio' : '音量'}</div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.bgmVolume')}</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={settings.bgmVolume}
              onChange={(e) => onUpdate('bgmVolume', parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.bgmVolume}%</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.sfxVolume')}</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={settings.sfxVolume}
              onChange={(e) => onUpdate('sfxVolume', parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.sfxVolume}%</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.voiceVolume')}</span>
            <input
              type="range" className="setting-slider" min="0" max="100" step="5"
              value={settings.voiceVolume}
              onChange={(e) => onUpdate('voiceVolume', parseInt(e.target.value))}
            />
            <span className="setting-value">{settings.voiceVolume}%</span>
          </div>
        </div>

        <div className="setting-section">
          <div className="setting-section-title">{isEn ? 'Display' : '显示'}</div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.fullscreen')}</span>
            <button
              className={`toggle-btn ${settings.fullscreen ? 'on' : ''}`}
              onClick={() => onUpdate('fullscreen', !settings.fullscreen)}
            >
              {settings.fullscreen ? (isEn ? 'On' : '开启') : (isEn ? 'Off' : '关闭')}
            </button>
          </div>
          <div className="setting-row">
            <span className="setting-label">{t('settings.skipRead')}</span>
            <button
              className={`toggle-btn ${settings.skipReadText ? 'on' : ''}`}
              onClick={() => onUpdate('skipReadText', !settings.skipReadText)}
            >
              {settings.skipReadText ? (isEn ? 'On' : '开启') : (isEn ? 'Off' : '关闭')}
            </button>
          </div>
        </div>

        <button className="setting-reset" onClick={onReset}>{t('settings.reset')}</button>
      </div>
    </div>
  );
}

export default memo(SettingsPanelImpl);
