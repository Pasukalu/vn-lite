/**
 * 音频系统 - BGM / SFX 合成器（纯函数）
 *
 * 项目没有任何真实音频文件，这里用 Web Audio API 程序化合成
 * 简单的占位音色（振荡器 / 白噪音 / 鼓点合成）。
 *
 * 每个合成器接收 AudioContext 与目标输出 GainNode，构建并启动
 * 对应的音频节点图，返回（BGM）或仅瞬时触发（SFX）。
 * 这些函数不持有任何 React 状态，可独立测试与复用。
 */

import {
  ActiveBGM,
  GAIN_FLOOR,
  createNoiseBuffer,
} from './utils';

// ===== BGM 合成器（每种 BGM 一种音色） =====

/** 雨声：循环白噪音经低通滤波，叠加一个低频隆隆声 */
export function buildRain(ctx: AudioContext, out: GainNode): ActiveBGM {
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
export function buildPiano(ctx: AudioContext, out: GainNode): ActiveBGM {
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
export function buildDrum(ctx: AudioContext, out: GainNode): ActiveBGM {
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
export function buildStrings(ctx: AudioContext, out: GainNode): ActiveBGM {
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

export function playSfxClick(ctx: AudioContext, out: GainNode): void {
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

export function playSfxDoor(ctx: AudioContext, out: GainNode): void {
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

export function playSfxBell(ctx: AudioContext, out: GainNode): void {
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

export function playSfxThud(ctx: AudioContext, out: GainNode): void {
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
