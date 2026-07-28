import { useRef, useEffect, useCallback } from 'react';
import {
  ActiveBGM,
  FADE_IN_MS,
  FADE_OUT_MS,
  GAIN_FLOOR,
  fadeOutAndStop,
  toGain,
} from './audio/utils';
import {
  buildDrum,
  buildPiano,
  buildRain,
  buildStrings,
  playSfxBell,
  playSfxClick,
  playSfxDoor,
  playSfxThud,
} from './audio/synthesizers';

/**
 * 视觉小说引擎 - 音频系统 hook
 *
 * 由于项目没有任何真实音频文件，底层用 Web Audio API 程序化合成
 * 简单的占位音色（振荡器 / 白噪音 / 鼓点合成）。具体的合成逻辑
 * 已抽取到 `./audio/synthesizers.ts`，工具函数与常量在 `./audio/utils.ts`。
 *
 * 三个独立通道：BGM（循环、淡入淡出）、SFX（一次性音效）、Voice（空实现）。
 * 音量 0-100 独立控制，互不影响。
 *
 * AudioContext 必须在用户交互后才能创建/恢复，因此本 hook 采用懒创建：
 * 首次调用 playBGM / playSFX 时才 new AudioContext()，并调用 resume()。
 *
 * 本文件仅保留 hook 本身的状态管理逻辑（refs / 生命周期 / 派发），
 * 不再内嵌任何音频合成细节。
 */

export interface AudioSettings {
  bgmVolume: number; // 0-100
  sfxVolume: number; // 0-100
  voiceVolume: number; // 0-100
}

export interface UseAudioReturn {
  playBGM: (bgmId: string | undefined) => void;
  playSFX: (sfxId: string | undefined) => void;
  playVoice: (voiceId: string | undefined) => void;
  stopAll: () => void;
  cleanup: () => void;
}

// ===== BGM 映射表 =====
// 与 assets.ts 中 BGM 素材 id 对应（占位音色）：
//   rain_loops  低频白噪音模拟雨声
//   calm_piano  和弦振荡器模拟钢琴
//   tense_drum  低频鼓点
//   sad_strings 缓慢弦乐
type BgmType = 'rain' | 'piano' | 'drum' | 'strings';
const BGM_SPECS: Record<string, BgmType> = {
  rain_loops: 'rain',
  calm_piano: 'piano',
  tense_drum: 'drum',
  sad_strings: 'strings',
};

// ===== SFX 映射表 =====
//   click 短促方波
//   door  低频噪声
//   bell  高频正弦波
//   thud  低频冲击
type SfxType = 'click' | 'door' | 'bell' | 'thud';
const SFX_SPECS: Record<string, SfxType> = {
  click: 'click',
  door: 'door',
  bell: 'bell',
  thud: 'thud',
};

// ===== Hook =====

export function useAudio(settings: AudioSettings): UseAudioReturn {
  const ctxRef = useRef<AudioContext | null>(null);
  const bgmMasterRef = useRef<GainNode | null>(null);
  const sfxMasterRef = useRef<GainNode | null>(null);
  const voiceMasterRef = useRef<GainNode | null>(null);
  const activeBgmRef = useRef<ActiveBGM | null>(null);
  const settingsRef = useRef<AudioSettings>(settings);

  /** 懒创建 AudioContext 与三路主增益（必须在用户交互后调用） */
  const ensureContext = useCallback((): AudioContext | null => {
    if (ctxRef.current) return ctxRef.current;

    const Ctor =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        : undefined;
    if (!Ctor) return null;

    const ctx = new Ctor();
    ctxRef.current = ctx;

    const s = settingsRef.current;
    const bgmMaster = ctx.createGain();
    bgmMaster.gain.value = toGain(s.bgmVolume);
    bgmMaster.connect(ctx.destination);
    bgmMasterRef.current = bgmMaster;

    const sfxMaster = ctx.createGain();
    sfxMaster.gain.value = toGain(s.sfxVolume);
    sfxMaster.connect(ctx.destination);
    sfxMasterRef.current = sfxMaster;

    const voiceMaster = ctx.createGain();
    voiceMaster.gain.value = toGain(s.voiceVolume);
    voiceMaster.connect(ctx.destination);
    voiceMasterRef.current = voiceMaster;

    return ctx;
  }, []);

  const resumeContext = useCallback((ctx: AudioContext) => {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        /* 忽略恢复失败 */
      });
    }
  }, []);

  /** 播放 BGM（切换时旧 BGM 淡出、新 BGM 淡入；传 undefined 仅停止） */
  const playBGM = useCallback(
    (bgmId: string | undefined) => {
      const ctx = ensureContext();
      if (!ctx) return;
      resumeContext(ctx);

      // 同一曲正在播放则跳过
      if (bgmId && activeBgmRef.current?.id === bgmId) return;

      // 淡出旧的
      const current = activeBgmRef.current;
      if (current) {
        fadeOutAndStop(ctx, current, FADE_OUT_MS);
        activeBgmRef.current = null;
      }

      if (!bgmId) return; // 仅停止

      const type = BGM_SPECS[bgmId];
      if (!type) return;

      const master = bgmMasterRef.current;
      if (!master) return;

      let next: ActiveBGM;
      switch (type) {
        case 'rain':
          next = buildRain(ctx, master);
          break;
        case 'piano':
          next = buildPiano(ctx, master);
          break;
        case 'drum':
          next = buildDrum(ctx, master);
          break;
        case 'strings':
          next = buildStrings(ctx, master);
          break;
      }
      next.id = bgmId;

      // 淡入
      const now = ctx.currentTime;
      const gain = next.instanceGain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(GAIN_FLOOR, now);
      gain.exponentialRampToValueAtTime(1, now + FADE_IN_MS / 1000);

      activeBgmRef.current = next;
    },
    [ensureContext, resumeContext]
  );

  /** 播放一次性音效 */
  const playSFX = useCallback(
    (sfxId: string | undefined) => {
      if (!sfxId) return;
      const ctx = ensureContext();
      if (!ctx) return;
      resumeContext(ctx);

      const type = SFX_SPECS[sfxId];
      if (!type) return;

      const out = sfxMasterRef.current;
      if (!out) return;

      switch (type) {
        case 'click':
          playSfxClick(ctx, out);
          break;
        case 'door':
          playSfxDoor(ctx, out);
          break;
        case 'bell':
          playSfxBell(ctx, out);
          break;
        case 'thud':
          playSfxThud(ctx, out);
          break;
      }
    },
    [ensureContext, resumeContext]
  );

  /**
   * 播放语音。
   * 占位实现：项目无真实语音文件，这里不产生任何声音。
   * 保留接口以便未来替换为真实音频播放。
   */
  const playVoice = useCallback((_voiceId: string | undefined) => {
    // 空实现：不播放实际语音
  }, []);

  /** 停止所有音频（淡出 BGM） */
  const stopAll = useCallback(() => {
    const ctx = ctxRef.current;
    const current = activeBgmRef.current;
    if (ctx && current) {
      fadeOutAndStop(ctx, current, FADE_OUT_MS);
      activeBgmRef.current = null;
    }
  }, []);

  /** 释放所有资源并关闭 AudioContext */
  const cleanup = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;

    const current = activeBgmRef.current;
    if (current && !current.stopped) {
      if (current.intervalId !== null) clearInterval(current.intervalId);
      for (const s of current.sources) {
        try {
          s.stop();
        } catch {
          /* 忽略 */
        }
        try {
          s.disconnect();
        } catch {
          /* 忽略 */
        }
      }
      try {
        current.instanceGain.disconnect();
      } catch {
        /* 忽略 */
      }
      current.stopped = true;
      activeBgmRef.current = null;
    }

    ctx.close().catch(() => {
      /* 忽略 */
    });
    ctxRef.current = null;
    bgmMasterRef.current = null;
    sfxMasterRef.current = null;
    voiceMasterRef.current = null;
  }, []);

  // 音量变化时平滑更新三路主增益
  const { bgmVolume, sfxVolume, voiceVolume } = settings;
  useEffect(() => {
    settingsRef.current = settings;
    const ctx = ctxRef.current;
    if (!ctx) return;

    const now = ctx.currentTime;
    const ramp = (node: GainNode | null, v: number) => {
      if (!node) return;
      const g = node.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(toGain(v), now + 0.1);
    };
    ramp(bgmMasterRef.current, bgmVolume);
    ramp(sfxMasterRef.current, sfxVolume);
    ramp(voiceMasterRef.current, voiceVolume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgmVolume, sfxVolume, voiceVolume]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return { playBGM, playSFX, playVoice, stopAll, cleanup };
}
