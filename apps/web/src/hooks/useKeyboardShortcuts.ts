import { useEffect } from 'react';
import type { SceneState } from '@vn-lite/shared';
import { captureThumbnail } from '../thumbnail';

export interface UseKeyboardShortcutsParams {
  view: string;
  overlay: string;
  scene: SceneState | null;
  isTyping: boolean;
  onAdvance: () => void;
  skipTypewriter: () => void;
  onBack: () => void;
  setAutoMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSkipMode: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDevConsole: React.Dispatch<React.SetStateAction<boolean>>;
  saveToSlot: (slot: number, data: string, title: string, text: string, thumbnail?: string) => void;
  engineRef: React.MutableRefObject<any>;
}

export function useKeyboardShortcuts(params: UseKeyboardShortcutsParams) {
  const {
    view, overlay, scene, isTyping, onAdvance, skipTypewriter, onBack,
    setAutoMode, setSkipMode, setShowDevConsole, saveToSlot, engineRef,
  } = params;

  useEffect(() => {
    if (view !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (overlay !== 'none') return;
      if (!scene || scene.ended) return;

      if (e.code === 'Space' || e.code === 'Enter') {
        if (scene.choices?.length) return;
        e.preventDefault();
        if (isTyping) { skipTypewriter(); return; }
        onAdvance();
      } else if (e.code === 'KeyA') {
        setAutoMode((p) => !p);
      } else if (e.code === 'KeyS' && !e.ctrlKey) {
        setSkipMode((p) => !p);
      } else if (e.ctrlKey && e.code === 'KeyS') {
        e.preventDefault();
        const engine = engineRef.current;
        if (engine && scene) {
          const thumb = captureThumbnail(scene);
          saveToSlot(0, engine.save(), scene.title, scene.dialogue?.text || '', thumb);
        }
      } else if (e.code === 'ArrowUp' || e.code === 'Backspace') {
        e.preventDefault();
        onBack();
      } else if (e.code === 'KeyD' && e.shiftKey) {
        e.preventDefault();
        setShowDevConsole((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, overlay, scene, isTyping, onAdvance, skipTypewriter, saveToSlot, onBack, setAutoMode, setSkipMode, setShowDevConsole, engineRef]);
}
