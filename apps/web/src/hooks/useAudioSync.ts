import { useEffect, useRef } from 'react';
import type { SceneState } from '@vn-lite/shared';

export interface UseAudioSyncParams {
  scene: SceneState | null;
  view: string;
  playBGM: (bgm: string | undefined) => void;
  playSFX: (sfx: string) => void;
  playVoice: (voice: string) => void;
}

export function useAudioSync(params: UseAudioSyncParams) {
  const { scene, view, playBGM, playSFX, playVoice } = params;

  const lastBgmRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view !== 'playing') return;
    const bgm = scene?.bgm;
    if (bgm !== lastBgmRef.current) {
      playBGM(bgm);
      lastBgmRef.current = bgm;
    }
  }, [scene?.bgm, view, playBGM]);

  const lastSfxRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view !== 'playing' || !scene?.sfx) return;
    if (scene.sfx !== lastSfxRef.current) {
      playSFX(scene.sfx);
      lastSfxRef.current = scene.sfx;
    }
  }, [scene?.sfx, view, playSFX]);

  const lastVoiceRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view !== 'playing' || !scene?.voice) return;
    if (scene.voice !== lastVoiceRef.current) {
      playVoice(scene.voice);
      lastVoiceRef.current = scene.voice;
    }
  }, [scene?.voice, view, playVoice]);
}
