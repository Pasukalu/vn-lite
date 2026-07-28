import { useRef, useState, useCallback } from 'react';
import { parse } from '@vn-lite/script';
import { Engine } from '@vn-lite/runtime';
import type { SceneState, HistoryEntry, Script } from '@vn-lite/shared';

export interface GameStats {
  steps: number;
  startTime: number;
}

export interface UseGameEngineParams {
  source: string;
  persistentVars: Record<string, any>;
  onEnding: (endingText: string, title: string) => void;
  onPlayTime: (seconds: number) => void;
  onIncrementPlayCount: () => void;
  autoSave: (data: string, title: string, endingText: string, thumbnail?: string) => void;
}

export interface UseGameEngineReturn {
  engineRef: React.MutableRefObject<Engine | null>;
  parsedScript: React.MutableRefObject<Script>;
  scene: SceneState | null;
  setScene: React.Dispatch<React.SetStateAction<SceneState | null>>;
  history: HistoryEntry[];
  setHistory: React.Dispatch<React.SetStateAction<HistoryEntry[]>>;
  stats: GameStats;
  endingsReached: string[];
  autoMode: boolean;
  skipMode: boolean;
  sceneHistory: string[];
  inputValue: string;
  setInputValue: React.Dispatch<React.SetStateAction<string>>;
  showDevConsole: boolean;
  setShowDevConsole: React.Dispatch<React.SetStateAction<boolean>>;
  setAutoMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSkipMode: React.Dispatch<React.SetStateAction<boolean>>;
  initEngine: () => void;
  onAdvance: () => void;
  onChoose: (i: number) => void;
  onBack: () => void;
  onRestart: () => void;
  onSubmitInput: () => void;
  handleSave: (slot: number) => void;
  handleLoad: (data: string) => void;
  handleMenuReturn: (stopAll: () => void, updateVars: (v: Record<string, any>) => void) => void;
  getAchievementName: (id: string) => string;
}

export function useGameEngine(params: UseGameEngineParams): UseGameEngineReturn {
  const { source, persistentVars, onEnding, onPlayTime, onIncrementPlayCount, autoSave } = params;
  const parsedScript = useRef(parse(source));
  const engineRef = useRef<Engine | null>(null);

  const [scene, setScene] = useState<SceneState | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [stats, setStats] = useState<GameStats>({ steps: 0, startTime: Date.now() });
  const [endingsReached, setEndingsReached] = useState<string[]>([]);
  const [autoMode, setAutoMode] = useState(false);
  const [skipMode, setSkipMode] = useState(false);
  const [sceneHistory, setSceneHistory] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [showDevConsole, setShowDevConsole] = useState(false);

  const initEngine = useCallback(() => {
    const parsed = parse(source);
    parsedScript.current = parsed;
    const engine = new Engine(parsed, persistentVars);
    engineRef.current = engine;
    setSceneHistory([]);
    const initial = engine.advance();
    setScene(initial);
    setHistory(engine.getHistory());
    setStats({ steps: 0, startTime: Date.now() });
    setEndingsReached([]);
    setAutoMode(false);
    setSkipMode(false);
    onIncrementPlayCount();
  }, [source, persistentVars, onIncrementPlayCount]);

  const onAdvance = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const s = engine.getState();
    if (s.ended) return;

    setSceneHistory((prev) => [...prev.slice(-30), engine.save()]);

    const next = engine.advance();
    setScene(next);
    setHistory(engine.getHistory());
    setStats((p) => ({ ...p, steps: p.steps + 1 }));

    if (next.ended && next.endingText) {
      setEndingsReached((prev) =>
        prev.includes(next.endingText!) ? prev : [...prev, next.endingText!],
      );
      onEnding(next.endingText, next.title);
      autoSave(engine.save(), next.title, next.endingText || '');
      const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
      onPlayTime(elapsed);
    }
  }, [autoSave, onEnding, onPlayTime, stats.startTime]);

  const onChoose = useCallback((i: number) => {
    const engine = engineRef.current;
    if (!engine) return;

    setSceneHistory((prev) => [...prev.slice(-30), engine.save()]);

    const next = engine.choose(i);
    setScene(next);
    setHistory(engine.getHistory());
    setStats((p) => ({ ...p, steps: p.steps + 1 }));

    if (next.ended && next.endingText) {
      setEndingsReached((prev) =>
        prev.includes(next.endingText!) ? prev : [...prev, next.endingText!],
      );
      onEnding(next.endingText, next.title);
      autoSave(engine.save(), next.title, next.endingText || '');
    }
  }, [autoSave, onEnding]);

  const onBack = useCallback(() => {
    setSceneHistory((prev) => {
      if (prev.length === 0) return prev;
      const engine = engineRef.current;
      if (!engine) return prev;

      const lastSave = prev[prev.length - 1];
      engine.load(lastSave);
      setScene(engine.getState());
      setHistory(engine.getHistory());
      return prev.slice(0, -1);
    });
  }, []);

  const onRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPersistentVars(persistentVars);
    const s = engine.restart();
    setScene(s);
    setHistory(engine.getHistory());
    setStats({ steps: 0, startTime: Date.now() });
    setAutoMode(false);
    setSkipMode(false);
    setSceneHistory([]);
    setShowDevConsole(false);
  }, [persistentVars]);

  const onSubmitInput = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const value = inputValue.trim() || scene?.inputRequest?.defaultValue || '';
    const next = engine.submitInput(value);
    setScene(next);
    setHistory(engine.getHistory());
    setInputValue('');
  }, [inputValue, scene?.inputRequest]);

  const handleSave = useCallback((slot: number) => {
    const engine = engineRef.current;
    if (!engine || !scene) return;
    autoSave(engine.save(), scene.title, scene.dialogue?.text || '');
  }, [scene, autoSave]);

  const handleLoad = useCallback((data: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.load(data);
    setScene(engine.getState());
    setHistory(engine.getHistory());
    setAutoMode(false);
    setSkipMode(false);
    setSceneHistory([]);
  }, []);

  const handleMenuReturn = useCallback((stopAll: () => void, updateVars: (v: Record<string, any>) => void) => {
    stopAll();
    const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
    if (elapsed > 0) onPlayTime(elapsed);
    const engine = engineRef.current;
    if (engine) {
      const persistVars = engine.getPersistent();
      if (Object.keys(persistVars).length > 0) {
        updateVars(persistVars);
      }
    }
    setAutoMode(false);
    setSkipMode(false);
  }, [stats.startTime, onPlayTime]);

  const getAchievementName = useCallback((id: string): string => {
    const def = parsedScript.current.achievements[id];
    return def?.name ?? id;
  }, []);

  return {
    engineRef,
    parsedScript,
    scene,
    setScene,
    history,
    setHistory,
    stats,
    endingsReached,
    autoMode,
    skipMode,
    sceneHistory,
    inputValue,
    setInputValue,
    showDevConsole,
    setShowDevConsole,
    setAutoMode,
    setSkipMode,
    initEngine,
    onAdvance,
    onChoose,
    onBack,
    onRestart,
    onSubmitInput,
    handleSave,
    handleLoad,
    handleMenuReturn,
    getAchievementName,
  };
}
