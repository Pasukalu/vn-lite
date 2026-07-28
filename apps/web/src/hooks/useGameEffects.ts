import { useEffect, useRef, useState } from 'react';
import type { SceneState } from '@vn-lite/shared';

export interface UseGameEffectsParams {
  scene: SceneState | null;
  view: string;
  onAdvance: () => void;
  isTyping: boolean;
  autoMode: boolean;
  skipMode: boolean;
  autoSpeed: number;
  resetTypewriter: () => void;
  skipTypewriter: () => void;
  engineRef: React.MutableRefObject<any>;
  unlockCG: (id: string) => void;
  unlockAchievement: (id: string) => void;
  updateVars: (vars: Record<string, any>) => void;
  setScene: React.Dispatch<React.SetStateAction<SceneState | null>>;
  setHistory: React.Dispatch<React.SetStateAction<any[]>>;
}

export function useGameEffects(params: UseGameEffectsParams) {
  const {
    scene, view, onAdvance, isTyping, autoMode, skipMode, autoSpeed,
    resetTypewriter, skipTypewriter, engineRef,
    unlockCG, unlockAchievement, updateVars, setScene, setHistory,
  } = params;

  const [effect, setEffect] = useState<'shake' | 'flash' | null>(null);
  const [transitionKey, setTransitionKey] = useState(0);
  const [achievementPopup, setAchievementPopup] = useState<string | null>(null);
  const [inventoryPopup, setInventoryPopup] = useState<{ id: string; action: string } | null>(null);
  const [timedChoiceKey, setTimedChoiceKey] = useState(0);

  // 限时选项超时
  useEffect(() => {
    if (!scene?.timedChoice || scene?.ended) return;
    setTimedChoiceKey((k) => k + 1);
    const timer = setTimeout(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const next = engine.timedChoiceTimeout();
      setScene(next);
      setHistory(engine.getHistory());
    }, scene.timedChoice * 1000);
    return () => clearTimeout(timer);
  }, [scene?.timedChoice, scene?.ended]);

  // 物品栏变更通知
  useEffect(() => {
    if (scene?.inventoryChanged) {
      const ch = scene.inventoryChanged;
      setInventoryPopup({ id: ch.id, action: ch.action });
      const timer = setTimeout(() => setInventoryPopup(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [scene?.inventoryChanged]);

  // 屏幕特效
  useEffect(() => {
    if (!scene?.effect) return;
    setEffect(scene.effect);
    const timer = setTimeout(() => setEffect(null), 400);
    return () => clearTimeout(timer);
  }, [scene?.effect, scene]);

  // 过渡效果
  useEffect(() => {
    if (scene?.transition) {
      setTransitionKey((k) => k + 1);
    }
  }, [scene?.transition]);

  // 暂停自动推进
  useEffect(() => {
    if (view !== 'playing' || !scene?.pause) return;
    const timer = setTimeout(() => onAdvance(), scene.pause * 1000);
    return () => clearTimeout(timer);
  }, [scene?.pause, view, onAdvance]);

  // 自动播放
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!autoMode || view !== 'playing') return;
    if (!scene || scene.ended || scene.choices?.length) return;
    if (isTyping) return;

    autoTimerRef.current = setTimeout(() => onAdvance(), autoSpeed);
    return () => { if (autoTimerRef.current) clearTimeout(autoTimerRef.current); };
  }, [autoMode, view, scene, isTyping, autoSpeed, onAdvance]);

  // 跳过模式
  const skipTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!skipMode || view !== 'playing') return;
    if (!scene || scene.ended || scene.choices?.length) return;

    skipTimerRef.current = setInterval(() => {
      skipTypewriter();
      onAdvance();
    }, 100);
    return () => { if (skipTimerRef.current) clearInterval(skipTimerRef.current); };
  }, [skipMode, view, scene, onAdvance, skipTypewriter]);

  // 重置打字机
  useEffect(() => {
    resetTypewriter();
  }, [scene?.dialogue?.text, resetTypewriter]);

  // CG 解锁追踪
  useEffect(() => {
    if (scene?.cgId) unlockCG(scene.cgId);
  }, [scene?.cgId, unlockCG]);

  // 成就触发通知
  useEffect(() => {
    if (scene?.achievementTriggered && scene.achievementTriggered.length > 0) {
      const achId = scene.achievementTriggered[0];
      unlockAchievement(achId);
      setAchievementPopup(achId);
      const timer = setTimeout(() => setAchievementPopup(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [scene?.achievementTriggered, unlockAchievement]);

  // 持久化变量同步
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || view !== 'playing') return;
    const interval = setInterval(() => {
      const persistVars = engine.getPersistent();
      if (Object.keys(persistVars).length > 0) {
        updateVars(persistVars);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [view, updateVars]);

  return {
    effect,
    transitionKey,
    achievementPopup,
    inventoryPopup,
    timedChoiceKey,
  };
}
