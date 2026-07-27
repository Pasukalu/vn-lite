import { useState, useEffect, useCallback } from 'react';
import type { PersistentData } from '@vn-lite/shared';

const STORAGE_KEY = 'vn-persistent';

const DEFAULT_DATA: PersistentData = {
  vars: {},
  endings: [],
  unlockedCGs: [],
  unlockedAchievements: [],
  playCount: 0,
  totalPlayTime: 0,
};

/**
 * 持久化数据 hook —— 跨周目保存的数据（存档不会丢失）。
 *
 * 存储：localStorage `vn-persistent`
 *
 * 包含：
 *   - 持久化变量
 *   - 已解锁结局
 *   - 已解锁 CG
 *   - 已解锁成就
 *   - 游玩统计
 */
export function usePersistent() {
  const [data, setData] = useState<PersistentData>(DEFAULT_DATA);

  // 从 localStorage 读取
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { setData({ ...DEFAULT_DATA, ...JSON.parse(saved) }); } catch {}
    }
  }, []);

  // 持久化
  const persist = useCallback((next: PersistentData) => {
    setData(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  // 更新持久化变量
  const updateVars = useCallback((vars: Record<string, any>) => {
    setData((prev) => {
      const next = { ...prev, vars: { ...vars } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 记录结局
  const addEnding = useCallback((endingText: string) => {
    setData((prev) => {
      if (prev.endings.includes(endingText)) return prev;
      const next = { ...prev, endings: [...prev.endings, endingText] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 解锁 CG
  const unlockCG = useCallback((cgId: string) => {
    setData((prev) => {
      if (prev.unlockedCGs.includes(cgId)) return prev;
      const next = { ...prev, unlockedCGs: [...prev.unlockedCGs, cgId] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 解锁成就
  const unlockAchievement = useCallback((achId: string) => {
    setData((prev) => {
      if (prev.unlockedAchievements.includes(achId)) return prev;
      const next = { ...prev, unlockedAchievements: [...prev.unlockedAchievements, achId] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 增加游玩次数
  const incrementPlayCount = useCallback(() => {
    setData((prev) => {
      const next = { ...prev, playCount: prev.playCount + 1 };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 累加游玩时间
  const addPlayTime = useCallback((seconds: number) => {
    setData((prev) => {
      const next = { ...prev, totalPlayTime: prev.totalPlayTime + seconds };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 重置全部持久化数据
  const resetAll = useCallback(() => {
    persist(DEFAULT_DATA);
  }, [persist]);

  return {
    data,
    updateVars,
    addEnding,
    unlockCG,
    unlockAchievement,
    incrementPlayCount,
    addPlayTime,
    resetAll,
  };
}
