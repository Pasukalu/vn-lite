/**
 * 音频系统 - 工具函数与常量
 *
 * 这里集中放置与 Web Audio API 相关的纯工具函数、常量以及活动 BGM
 * 资源描述类型。它们不依赖 React，可被 useAudio hook 与各合成器复用。
 */

// ===== 常量 =====

/** 0-100 音量 -> 0-1 增益 */
export const toGain = (v: number): number =>
  Math.max(0, Math.min(100, v)) / 100;

/** BGM 淡出时长（毫秒） */
export const FADE_OUT_MS = 600;
/** BGM 淡入时长（毫秒） */
export const FADE_IN_MS = 800;
/** 振荡器增益下限，避免 exponentialRamp 起始/终止于 0 */
export const GAIN_FLOOR = 0.0001;

// ===== 活动中的 BGM 资源 =====

export interface ActiveBGM {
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

// ===== 工具函数（纯函数） =====

/** 生成一段白噪音 AudioBuffer，首尾做淡化解循环点击声 */
export function createNoiseBuffer(
  ctx: AudioContext,
  seconds: number
): AudioBuffer {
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
export function fadeOutAndStop(
  ctx: AudioContext,
  active: ActiveBGM,
  ms: number
): void {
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
