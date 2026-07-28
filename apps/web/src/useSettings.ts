import { useState, useEffect, useCallback } from 'react';
import { GameSettings, DEFAULT_SETTINGS } from '@vn-lite/shared';

/**
 * 设置管理 hook，使用 localStorage 持久化。
 *
 * 键名：`vn-settings`
 *
 * 用法：
 *   const { settings, update, reset } = useSettings();
 *   update('textSpeed', 60);
 */
export function useSettings() {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);

  // 从 localStorage 读取
  useEffect(() => {
    const saved = localStorage.getItem('vn-settings');
    if (saved) {
      try { setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) }); } catch {}
    }
  }, []);

  // 更新单个设置项并持久化
  const update = useCallback((key: keyof GameSettings, value: number | boolean | string) => {
    setSettings(prev => {
      const next = { ...prev, [key]: value };
      localStorage.setItem('vn-settings', JSON.stringify(next));
      return next;
    });
  }, []);

  // 重置为默认
  const reset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.setItem('vn-settings', JSON.stringify(DEFAULT_SETTINGS));
  }, []);

  return { settings, update, reset };
}
