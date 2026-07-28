import { useState, useEffect, useCallback } from 'react';

/**
 * 存档槽位数量（0-9 为手动槽位，0 为快速存档，11 为自动存档）。
 */
export const SLOT_COUNT = 12;
/** 快速存档槽位 */
export const QUICK_SAVE_SLOT = 0;
/** 自动存档槽位 */
export const AUTO_SAVE_SLOT = 11;

export interface SaveSlot {
  slot: number;
  title: string;      // 存档时的场景标题
  timestamp: number;  // 存档时间戳
  thumbnail?: string; // 缩略图（可选，暂不实现）
  data: string;       // 引擎 save() 产生的 JSON 字符串
  dialogueText: string; // 存档时的台词文本（预览用）
}

/**
 * 多槽位存档系统 hook，使用 localStorage 持久化，支持 12 个存档槽位。
 *
 * 键名：`vn-save-slot-${i}`
 *
 * 槽位约定：
 *   - 0：快速存档（quickSave / quickLoad）
 *   - 1-10：手动存档
 *   - 11：自动存档（autoSave）
 *
 * 用法：
 *   const { slots, saveToSlot, loadFromSlot, deleteSlot, quickSave, quickLoad, autoSave } = useSaveSlots();
 *   saveToSlot(1, engine.save(), '第一章', '你好，世界');
 *   const snapshot = loadFromSlot(1);
 */
export function useSaveSlots() {
  const [slots, setSlots] = useState<(SaveSlot | null)[]>([]);

  // 初始化：从 localStorage 读取 12 个槽位
  useEffect(() => {
    const loaded: (SaveSlot | null)[] = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      const raw = localStorage.getItem(`vn-save-slot-${i}`);
      loaded.push(raw ? JSON.parse(raw) : null);
    }
    setSlots(loaded);
  }, []);

  // 保存到指定槽位
  const saveToSlot = useCallback(
    (slot: number, data: string, title: string, dialogueText: string, thumbnail?: string) => {
      if (slot < 0 || slot >= SLOT_COUNT) return;
      const entry: SaveSlot = {
        slot,
        title,
        timestamp: Date.now(),
        data,
        dialogueText,
        thumbnail,
      };
      localStorage.setItem(`vn-save-slot-${slot}`, JSON.stringify(entry));
      setSlots(prev => {
        const next = [...prev];
        next[slot] = entry;
        return next;
      });
    },
    [],
  );

  // 从指定槽位读取
  const loadFromSlot = useCallback((slot: number): SaveSlot | null => {
    if (slot < 0 || slot >= SLOT_COUNT) return null;
    return slots[slot] ?? null;
  }, [slots]);

  // 删除指定槽位
  const deleteSlot = useCallback((slot: number) => {
    if (slot < 0 || slot >= SLOT_COUNT) return;
    localStorage.removeItem(`vn-save-slot-${slot}`);
    setSlots(prev => {
      const next = [...prev];
      next[slot] = null;
      return next;
    });
  }, []);

  // 快速存档（槽位 0）
  const quickSave = useCallback(
    (data: string, title: string, dialogueText: string, thumbnail?: string) => {
      saveToSlot(QUICK_SAVE_SLOT, data, title, dialogueText, thumbnail);
    },
    [saveToSlot],
  );

  // 快速读档（槽位 0）
  const quickLoad = useCallback((): SaveSlot | null => {
    return slots[QUICK_SAVE_SLOT] ?? null;
  }, [slots]);

  // 自动存档（槽位 11）
  const autoSave = useCallback(
    (data: string, title: string, dialogueText: string, thumbnail?: string) => {
      saveToSlot(AUTO_SAVE_SLOT, data, title, dialogueText, thumbnail);
    },
    [saveToSlot],
  );

  return { slots, saveToSlot, loadFromSlot, deleteSlot, quickSave, quickLoad, autoSave };
}
