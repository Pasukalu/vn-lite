import { useRef, useEffect, useCallback } from 'react';

/**
 * 视觉小说引擎 - 音频系统 hook
 *
 * 由于项目没有任何真实音频文件，这里用 Web Audio API 程序化合成
 * 简单的占位音色（振荡器 / 白噪音 / 鼓点合成）。
 *
 * 三个独立通道：BGM（循环、淡入淡出）、SFX（一次性音效）、Voice（空实现）。
 * 音量 0-100 独立控制，互不影响。
 *
 * AudioContext 必须在用户交互后才能创建/恢复，因此本 hook 采用懒创建：
 * 首次调用 playBGM / playSFX 时才 new AudioContext()，并调用 resume()。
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

// ===== 常量 =====

/** 0-100 音量 -> 0-1 增益 */
const toGain = (v: number): number => Math.max(0, Math.min(100, v)) / 100;

/** BGM 淡出时长（毫秒） */
const FADE_OUT_MS = 600;
/** BGM 淡入时长（毫秒） */
const FADE_IN_MS = 800;
/** 振荡器增益下限，避免 exponentialRamp 起始/终止于 0 */
const GAIN_FLOOR = 0.0001;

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

// ===== 活动中的 BGM 资源 =====

interface ActiveBGM {
  id: string;
  /** 该 BGM 实例自身的增益，用于淡入淡出（与全局 bgm 音量解耦） */
  instanceGain: GainNode;
  /** 所有需要 stop / disconnect 的源节点 */
  sources: AudioScheduledSourceNode[];
  /** 鼓点等周期调度用的 interval 句柄 */
  intervalId: ReturnType<typeof setInterval> | null;
  /** 是否已开始淡出/停止，避免重复清理 */
  stopped: boolean;
}

// ===== 工具函数（纯函数，模块级） =====

/** 生成一段白噪音 AudioBuffer，首尾做淡化解循环点击声 */
function createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  // 首尾各 50ms 线性淡到 0，消除循环点咔哒声
  const fade = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < fade && i < length; i++) {
    const a = i / fade;
    data[i] *= a;
    data[length - 1 - i] *= a;
  }
  return buffer;
}

/** 淡出并停止一个活动 BGM */
function fadeOutAndStop(ctx: AudioContext, active: ActiveBGM, ms: number): void {
  if (active.stopped) return;
  active.stopped = true;

  if (active.intervalId !== null) {
    clearInterval(active.intervalId);
    active.intervalId = null;
  }

  const now = ctx.currentTime;
  const gain = active.instanceGain.gain;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(GAIN_FLOOR, now + ms / 1000);

  const stopAt = now + ms / 1000 + 0.05;
  for (const s of active.sources) {
    try {
      s.stop(stopAt);
    } catch {
      /* 已停止则忽略 */
    }
  }

  // 淡出完成后断开连接，释放节点
  setTimeout(() => {
    for (const s of active.sources) {
      try {
        s.disconnect();
      } catch {
        /* 忽略 */
      }
    }
    try {
      active.instanceGain.disconnect();
    } catch {
      /* 忽略 */
    }
  }, ms + 120);
}

// ===== BGM 合成器（每种 BGM 一种音色） =====

/** 雨声：循环白噪音经低通滤波，叠加一个低频隆隆声 */
function buildRain(ctx: AudioContext, out: GainNode): ActiveBGM {
  const instanceGain = ctx.createGain();
  instanceGain.gain.value = GAIN_FLOOR;
  instanceGain.connect(out);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.Q.value = 0.4;

  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, 4);
  noise.loop = true;
  noise.connect(lp);
  lp.connect(instanceGain);
  noise.start();

  // 低频隆隆，增加雨声厚度
  const rumble = ctx.createOscillator();
  rumble.type = 'sine';
  rumble.frequency.value = 55;
  const rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0.05;
  rumble.connect(rumbleGain);
  rumbleGain.connect(instanceGain);
  rumble.start();

  return {
    id: '',
    instanceGain,
    sources: [noise, rumble],
    intervalId: null,
    stopped: false,
  };
}

/** 钢琴：C 大调和弦（三角波）+ 缓慢颤音 LFO */
function buildPiano(ctx: AudioContext, out: GainNode): ActiveBGM {
  const instanceGain = ctx.createGain();
  instanceGain.gain.value = GAIN_FLOOR;
  instanceGain.connect(out);

  // musicGain 承载 LFO 调制，与淡入淡出的 instanceGain 解耦
  const musicGain = ctx.createGain();
  musicGain.gain.value = 0.9;
  musicGain.connect(instanceGain);

  // C4 E4 G4 C5
  const freqs = [261.63, 329.63, 392.0, 523.25];
  const sources: AudioScheduledSourceNode[] = [];
  for (const f of freqs) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.14;
    osc.connect(g);
    g.connect(musicGain);
    osc.start();
    sources.push(osc);
  }

  // 0.6Hz 颤音
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.6;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.06;
  lfo.connect(lfoGain);
  lfoGain.connect(musicGain.gain);
  lfo.start();
  sources.push(lfo);

  return {
    id: '',
    instanceGain,
    sources,
    intervalId: null,
    stopped: false,
  };
}

/** 单次底鼓（kick）：正弦波频率快速下扫 + 包络 */
function scheduleKick(ctx: AudioContext, out: GainNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(130, now);
  osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);

  const g = ctx.createGain();
  g.gain.setValueAtTime(GAIN_FLOOR, now);
  g.gain.exponentialRampToValueAtTime(0.9, now + 0.01);
  g.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + 0.25);

  osc.connect(g);
  g.connect(out);
  osc.start(now);
  osc.stop(now + 0.3);
}

/** 紧张鼓点：周期性底鼓 */
function buildDrum(ctx: AudioContext, out: GainNode): ActiveBGM {
  const instanceGain = ctx.createGain();
  instanceGain.gain.value = GAIN_FLOOR;
  instanceGain.connect(out);

  scheduleKick(ctx, instanceGain);
  const intervalId = setInterval(() => {
    scheduleKick(ctx, instanceGain);
  }, 600);

  return {
    id: '',
    instanceGain,
    sources: [],
    intervalId,
    stopped: false,
  };
}

/** 缓慢弦乐：A 小调 pad（锯齿波双失谐合奏）+ 低通 + 慢颤音 */
function buildStrings(ctx: AudioContext, out: GainNode): ActiveBGM {
  const instanceGain = ctx.createGain();
  instanceGain.gain.value = GAIN_FLOOR;
  instanceGain.connect(out);

  const musicGain = ctx.createGain();
  musicGain.gain.value = 0.9;
  musicGain.connect(instanceGain);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 800;
  lp.Q.value = 0.7;
  lp.connect(musicGain);

  // A3 C4 E4 A4
  const freqs = [220, 261.63, 329.63, 440];
  const sources: AudioScheduledSourceNode[] = [];
  const oscNodes: OscillatorNode[] = [];
  for (const f of freqs) {
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = 0.06;
      osc.connect(g);
      g.connect(lp);
      osc.start();
      oscNodes.push(osc);
      sources.push(osc);
    }
  }

  // 慢颤音（4.5Hz，±4 cents）
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 4.5;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 4;
  lfo.connect(lfoGain);
  for (const osc of oscNodes) {
    lfoGain.connect(osc.detune);
  }
  lfo.start();
  sources.push(lfo);

  return {
    id: '',
    instanceGain,
    sources,
    intervalId: null,
    stopped: false,
  };
}

// ===== SFX 合成器（一次性） =====

function playSfxClick(ctx: AudioContext, out: GainNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1000, now);
  osc.frequency.exponentialRampToValueAtTime(600, now + 0.05);

  const g = ctx.createGain();
  g.gain.setValueAtTime(GAIN_FLOOR, now);
  g.gain.exponentialRampToValueAtTime(0.3, now + 0.005);
  g.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + 0.06);

  osc.connect(g);
  g.connect(out);
  osc.start(now);
  osc.stop(now + 0.08);
}

function playSfxDoor(ctx: AudioContext, out: GainNode): void {
  const now = ctx.currentTime;
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, 0.4);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 400;

  const g = ctx.createGain();
  g.gain.setValueAtTime(GAIN_FLOOR, now);
  g.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
  g.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + 0.35);

  noise.connect(lp);
  lp.connect(g);
  g.connect(out);
  noise.start(now);
  noise.stop(now + 0.4);
}

function playSfxBell(ctx: AudioContext, out: GainNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 1568; // G6

  const g = ctx.createGain();
  g.gain.setValueAtTime(GAIN_FLOOR, now);
  g.gain.exponentialRampToValueAtTime(0.4, now + 0.01);
  g.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + 0.6);

  osc.connect(g);
  g.connect(out);
  osc.start(now);
  osc.stop(now + 0.65);
}

function playSfxThud(ctx: AudioContext, out: GainNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);

  const g = ctx.createGain();
  g.gain.setValueAtTime(GAIN_FLOOR, now);
  g.gain.exponentialRampToValueAtTime(0.6, now + 0.005);
  g.gain.exponentialRampToValueAtTime(GAIN_FLOOR, now + 0.18);

  osc.connect(g);
  g.connect(out);
  osc.start(now);
  osc.stop(now + 0.2);
}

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
