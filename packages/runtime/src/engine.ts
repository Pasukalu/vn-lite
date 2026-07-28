// VN-Lite 运行时引擎

import type {
  Script, SceneState, CharacterOnStage, ScriptNode,
  CommandNode, HistoryEntry, CharacterDef,
  ParticleType, NvlBlock, ScreenImage, PersistentData, WhileNode
} from '@vn-lite/shared';
import { ExprEvaluator } from './expr/evaluator';
import { interpolate } from './expr/interpolate';

// ===== 状态工厂 =====

/** 创建初始场景状态，统一 constructor/restart 的初始化逻辑 */
function createInitialState(script: Script): SceneState {
  return {
    title: script.title,
    characters: [],
    ended: false,
    recordHistory: true,
    images: [],
    particle: 'none',
    inventory: {},
  };
}

/** While 循环上下文 */
interface WhileLoopContext {
  node: WhileNode;
  bodyIndex: number;
}

/** advanceThrough 返回值 */
interface AdvanceResult {
  ended: boolean;
  newIndex?: number;
}

// ===== 引擎 =====

export class Engine {
  private script: Script;
  private index = 0;
  private state: SceneState;
  private vars: Record<string, any> = {};
  private persistent: Record<string, any> = {};
  private history: HistoryEntry[] = [];
  private recordHistory = true;
  private callStack: number[] = [];
  private nvlMode = false;
  private nvlBlocks: NvlBlock[] = [];
  private images: ScreenImage[] = [];
  private windowVisible = true;
  private cgId: string | undefined;
  private triggeredAchievements: string[] = [];
  private particle: ParticleType = 'none';
  private sideImage: string | undefined;
  private inventory: Record<string, number> = {};
  private pendingTimedChoice: number | undefined;
  private videoId: string | undefined;
  private whileLoopContext: WhileLoopContext | null = null;

  constructor(script: Script, persistentVars?: Record<string, any>) {
    this.script = script;
    this.persistent = persistentVars ?? {};
    this.state = createInitialState(script);
  }

  // ===== 状态更新辅助 =====

  /** 不可变状态更新，确保 React 能检测变化 */
  private updateState(patch: Partial<SceneState>): void {
    this.state = { ...this.state, ...patch };
  }

  // ===== 推进逻辑 =====

  /** 从当前位置推进，直到遇到 dialogue/choice/ending/pause 或脚本结束 */
  advance(): SceneState {
    if (this.state.ended) return this.state;

    const result = this.advanceThrough(this.script.nodes, this.index);

    if (result.ended) {
      this.updateState({ ended: true, endingText: this.state.dialogue?.text ?? '' });
      return this.state;
    }

    if (result.newIndex !== undefined) {
      this.index = result.newIndex;
    }

    return this.state;
  }

  /**
   * 推进节点序列，处理 if 块的递归执行。
   *
   * @param nodes        要遍历的节点列表（主脚本或 if/while 分支体）
   * @param startIndex   起始索引
   * @param isMainScript true=到末尾视为结局；false=到末尾正常返回
   */
  private advanceThrough(nodes: ScriptNode[], startIndex: number, isMainScript = true): AdvanceResult {
    let i = startIndex;

    while (i < nodes.length) {
      const node = nodes[i];

      if (node.type === 'label') { i++; continue; }

      if (node.type === 'jump') {
        i = this.resolveLabel(node.target);
        this.index = i;
        nodes = this.script.nodes;
        isMainScript = true;
        continue;
      }

      if (node.type === 'assign') {
        const value = ExprEvaluator.eval(node.expression, this.vars, this.persistent);
        if (node.persistent) {
          this.persistent[node.variable] = value;
        } else {
          this.vars[node.variable] = value;
        }
        i++; this.index = i;
        continue;
      }

      if (node.type === 'if') {
        let matched = false;
        for (const branch of node.branches) {
          if (ExprEvaluator.eval(branch.condition, this.vars, this.persistent)) {
            const sub = this.advanceThrough(branch.body, 0, false);
            if (sub.ended) return { ended: true };
            if (sub.newIndex !== undefined) {
              this.index = i + 1;
              return { ended: false, newIndex: i + 1 };
            }
            matched = true;
            break;
          }
        }
        if (!matched && node.elseBody) {
          const sub = this.advanceThrough(node.elseBody, 0, false);
          if (sub.ended) return { ended: true };
          if (sub.newIndex !== undefined) {
            this.index = i + 1;
            return { ended: false, newIndex: i + 1 };
          }
        }
        i++; this.index = i;
        continue;
      }

      if (node.type === 'while') {
        const hasContext = this.whileLoopContext && this.whileLoopContext.node === node;
        const bodyIndex = hasContext ? this.whileLoopContext!.bodyIndex : 0;

        if (!hasContext) {
          if (!ExprEvaluator.eval(node.condition, this.vars, this.persistent)) {
            i++; this.index = i;
            continue;
          }
          this.whileLoopContext = { node, bodyIndex: 0 };
        }

        const sub = this.advanceThrough(node.body, bodyIndex, false);
        if (sub.ended) return { ended: true };
        if (sub.newIndex !== undefined) {
          this.whileLoopContext!.bodyIndex = sub.newIndex;
          this.index = i;
          return { ended: false, newIndex: i };
        }

        if (ExprEvaluator.eval(node.condition, this.vars, this.persistent)) {
          this.whileLoopContext!.bodyIndex = 0;
          this.index = i;
          continue;
        } else {
          this.whileLoopContext = null;
          i++; this.index = i;
          continue;
        }
      }

      if (node.type === 'input') {
        this.updateState({
          inputRequest: {
            variable: node.variable,
            prompt: node.prompt,
            defaultValue: node.defaultValue,
            persistent: node.persistent,
          },
        });
        this.index = i + 1;
        return { ended: false, newIndex: i + 1 };
      }

      if (node.type === 'command') {
        this.applyCommand(node);

        if (node.kind === 'call' || node.kind === 'return') {
          i = this.index;
          nodes = this.script.nodes;
          isMainScript = true;
          continue;
        }

        i++; this.index = i;
        if (node.kind === 'ending') {
          this.updateState({ ended: true, endingText: this.state.dialogue?.text ?? '' });
          return { ended: true };
        }
        if (node.kind === 'pause') {
          this.index = i;
          this.updateState({ pause: parseFloat(node.args[0] || '1') });
          return { ended: false, newIndex: i };
        }
        continue;
      }

      if (node.type === 'dialogue') {
        const text = interpolate(node.text, this.vars, this.persistent);
        const speaker = node.speaker ? interpolate(node.speaker, this.vars, this.persistent) : undefined;

        if (this.nvlMode) {
          this.nvlBlocks = [...this.nvlBlocks, { speaker, text }];
          this.updateState({
            dialogue: { speaker, text },
            nvlMode: true,
            nvlBlocks: [...this.nvlBlocks],
            recordHistory: this.recordHistory,
            windowVisible: this.windowVisible,
          });
        } else {
          this.updateState({
            dialogue: { speaker, text },
            nvlMode: false,
            recordHistory: this.recordHistory,
            windowVisible: this.windowVisible,
          });
        }

        if (this.recordHistory) {
          this.history.push({ speaker, text, timestamp: Date.now() });
        }
        this.index = i + 1;
        return { ended: false, newIndex: i + 1 };
      }

      if (node.type === 'choice') {
        const visibleOptions = node.options.filter((opt) => {
          if (!opt.condition) return true;
          return ExprEvaluator.eval(opt.condition, this.vars, this.persistent);
        });
        const options = visibleOptions.map((opt) => ({
          text: interpolate(opt.text, this.vars, this.persistent),
          target: opt.target,
          condition: opt.condition,
        }));
        const timedChoice = this.pendingTimedChoice;
        this.pendingTimedChoice = undefined;
        this.updateState({ choices: options, timedChoice });
        this.index = i + 1;
        return { ended: false, newIndex: i + 1 };
      }

      i++; this.index = i;
    }

    if (isMainScript) {
      this.updateState({ ended: true, endingText: this.state.dialogue?.text ?? '' });
      return { ended: true };
    }
    return { ended: false };
  }

  // ===== 玩家交互 =====

  /** 玩家选择某个选项 */
  choose(optionIndex: number): SceneState {
    const choices = this.state.choices;
    if (!choices || optionIndex < 0 || optionIndex >= choices.length) return this.state;
    const target = choices[optionIndex].target;
    this.updateState({ choices: undefined, timedChoice: undefined });
    if (this.nvlMode) {
      this.nvlBlocks = [];
    }
    this.index = this.resolveLabel(target);
    return this.advance();
  }

  /** 玩家提交文本输入 */
  submitInput(value: string): SceneState {
    const req = this.state.inputRequest;
    if (!req) return this.state;
    if (req.persistent) {
      this.persistent[req.variable] = value;
    } else {
      this.vars[req.variable] = value;
    }
    this.updateState({ inputRequest: undefined });
    return this.advance();
  }

  /** 限时选项超时：自动选择第一个选项（或无选项时跳过） */
  timedChoiceTimeout(): SceneState {
    const choices = this.state.choices;
    this.updateState({ timedChoice: undefined });
    if (choices && choices.length > 0) {
      return this.choose(0);
    }
    return this.advance();
  }

  // ===== 查询方法 =====

  getInventory(): Record<string, number> { return { ...this.inventory }; }
  getState(): SceneState { return this.state; }
  getVars(): Record<string, any> { return { ...this.vars }; }
  getPersistent(): Record<string, any> { return { ...this.persistent }; }
  getHistory(): HistoryEntry[] { return [...this.history]; }
  getCharacters(): Record<string, CharacterDef> { return { ...this.script.characters }; }
  getAchievements(): Record<string, any> { return { ...this.script.achievements }; }
  getCGs(): Record<string, string> { return { ...this.script.cgs }; }
  getTriggeredAchievements(): string[] { return [...this.triggeredAchievements]; }

  // ===== 生命周期 =====

  /** 回到开头重玩（持久化变量保留） */
  restart(): SceneState {
    this.index = 0;
    this.vars = {};
    this.history = [];
    this.callStack = [];
    this.recordHistory = true;
    this.nvlMode = false;
    this.nvlBlocks = [];
    this.images = [];
    this.windowVisible = true;
    this.cgId = undefined;
    this.particle = 'none';
    this.sideImage = undefined;
    this.inventory = {};
    this.pendingTimedChoice = undefined;
    this.videoId = undefined;
    this.whileLoopContext = null;
    // 注意：triggeredAchievements 不重置，成就跨周目保留
    this.state = createInitialState(this.script);
    return this.advance();
  }

  // ===== 存档 / 读档 =====

  save(): string {
    return JSON.stringify({
      index: this.index,
      state: this.state,
      vars: this.vars,
      history: this.history.slice(-50),
      nvlMode: this.nvlMode,
      nvlBlocks: this.nvlBlocks,
      images: this.images,
      windowVisible: this.windowVisible,
      particle: this.particle,
      sideImage: this.sideImage,
      inventory: this.inventory,
      whileLoopContext: this.whileLoopContext,
      callStack: this.callStack,
      recordHistory: this.recordHistory,
      triggeredAchievements: this.triggeredAchievements,
      cgId: this.cgId,
      pendingTimedChoice: this.pendingTimedChoice,
      videoId: this.videoId,
    });
  }

  load(data: string): SceneState {
    const obj = JSON.parse(data);
    this.index = obj.index;
    this.state = obj.state;
    this.vars = obj.vars || {};
    this.history = obj.history || [];
    this.nvlMode = obj.nvlMode || false;
    this.nvlBlocks = obj.nvlBlocks || [];
    this.images = obj.images || [];
    this.windowVisible = obj.windowVisible !== false;
    this.particle = obj.particle || 'none';
    this.sideImage = obj.sideImage;
    this.inventory = obj.inventory || {};
    this.whileLoopContext = obj.whileLoopContext || null;
    this.callStack = obj.callStack || [];
    this.recordHistory = obj.recordHistory !== false;
    this.triggeredAchievements = obj.triggeredAchievements || [];
    this.cgId = obj.cgId;
    this.pendingTimedChoice = obj.pendingTimedChoice;
    this.videoId = obj.videoId;
    return { ...this.state };
  }

  /** 获取持久化数据（用于存到 localStorage） */
  getPersistentData(): PersistentData {
    return {
      vars: { ...this.persistent },
      endings: [],
      unlockedCGs: [],
      unlockedAchievements: [...this.triggeredAchievements],
      playCount: 0,
      totalPlayTime: 0,
    };
  }

  /** 设置持久化数据（从 localStorage 恢复） */
  setPersistentVars(vars: Record<string, any>): void {
    this.persistent = { ...vars };
  }

  // ===== 内部辅助 =====

  private resolveLabel(name: string): number {
    const i = this.script.labels[name];
    if (i === undefined) throw new Error(`未知跳转目标: ${name}`);
    return i;
  }

  /** 执行指令，按职能域分发 */
  private applyCommand(node: CommandNode): void {
    const stageKinds = ['bg', 'scene', 'char', 'clear', 'show', 'hide', 'transform'];
    const audioKinds = ['bgm', 'sfx', 'voice', 'stop'];
    const effectKinds = ['shake', 'flash', 'particle', 'weather'];
    const uiKinds = ['nvl', 'window', 'sideimage'];
    const metaKinds = ['achievement', 'cg', 'inventory', 'timedchoice', 'video', 'history', 'call', 'return', 'ending', 'pause'];

    if (stageKinds.includes(node.kind)) {
      this.applyStageCommand(node);
    } else if (audioKinds.includes(node.kind)) {
      this.applyAudioCommand(node);
    } else if (effectKinds.includes(node.kind)) {
      this.applyEffectCommand(node);
    } else if (uiKinds.includes(node.kind)) {
      this.applyUICommand(node);
    } else if (metaKinds.includes(node.kind)) {
      this.applyMetaCommand(node);
    }
  }

  /** 舞台指令：背景/场景/角色/清除/图片/变换 */
  private applyStageCommand(node: CommandNode): void {
    const { kind, args, transition, transitionDuration } = node;
    const dur = transitionDuration ?? 0.5;

    switch (kind) {
      case 'bg': {
        const t = transition ? { type: transition, duration: dur, target: 'bg' as const } : undefined;
        this.updateState({ background: args[0], transition: t });
        break;
      }
      case 'scene': {
        const t = transition ? { type: transition, duration: dur, target: 'scene' as const } : undefined;
        this.updateState({ background: args[0], characters: [], transition: t });
        break;
      }
      case 'char': {
        const [id, expression = 'default', position = 'center'] = args;
        const arr = this.state.characters;
        const idx = arr.findIndex((c) => c.id === id);
        const ch: CharacterOnStage = { id, expression, position: position as CharacterOnStage['position'], entering: true };
        const characters = idx >= 0
          ? arr.map((c) => (c.id === id ? ch : c))
          : [...arr, ch];
        const t = transition ? { type: transition, duration: dur, target: 'char' as const } : undefined;
        this.updateState({ characters, transition: t });
        break;
      }
      case 'clear': {
        const what = args[0];
        if (what === 'bg') this.updateState({ background: undefined });
        else if (what === 'all') this.updateState({ background: undefined, characters: [] });
        else this.updateState({ characters: [] });
        break;
      }
      case 'show': {
        const [id, position = 'center'] = args;
        const img: ScreenImage = { id, position: position as ScreenImage['position'] };
        const existing = this.images.findIndex((im) => im.id === id);
        if (existing >= 0) {
          this.images = this.images.map((im) => (im.id === id ? img : im));
        } else {
          this.images = [...this.images, img];
        }
        this.updateState({ images: [...this.images] });
        break;
      }
      case 'hide': {
        const [id] = args;
        this.images = this.images.filter((im) => im.id !== id);
        this.updateState({ images: [...this.images] });
        break;
      }
      case 'transform': {
        const [charId, prop, value] = args;
        const chars = this.state.characters;
        const idx = chars.findIndex((c) => c.id === charId);
        if (idx >= 0) {
          const ch = chars[idx];
          const transform = { ...(ch.transform || {}) };
          const numVal = parseFloat(value);
          switch (prop) {
            case 'scale': transform.scale = numVal; break;
            case 'alpha': transform.alpha = numVal; break;
            case 'x': transform.x = numVal; break;
            case 'y': transform.y = numVal; break;
            case 'rotate': transform.rotate = numVal; break;
          }
          const characters = chars.map((c) => c.id === charId ? { ...c, transform } : c);
          this.updateState({ characters });
        }
        break;
      }
    }
  }

  /** 音频指令：BGM/SFX/Voice/停止 */
  private applyAudioCommand(node: CommandNode): void {
    const { kind, args } = node;

    switch (kind) {
      case 'bgm':
        this.updateState({ bgm: args[0] });
        break;
      case 'sfx':
        this.updateState({ sfx: args[0] });
        break;
      case 'voice':
        this.updateState({ voice: args[0] });
        break;
      case 'stop': {
        const what = args[0] || 'all';
        const patch: Partial<SceneState> = {};
        if (what === 'bgm' || what === 'all') patch.bgm = undefined;
        if (what === 'sfx' || what === 'all') patch.sfx = undefined;
        if (what === 'voice' || what === 'all') patch.voice = undefined;
        this.updateState(patch);
        break;
      }
    }
  }

  /** 特效指令：震动/闪烁/粒子/天气 */
  private applyEffectCommand(node: CommandNode): void {
    const { kind, args } = node;

    switch (kind) {
      case 'shake':
        this.updateState({ effect: 'shake' });
        break;
      case 'flash':
        this.updateState({ effect: 'flash' });
        break;
      case 'particle':
      case 'weather': {
        const type = args[0] as string;
        if (type === 'off' || type === 'clear' || type === 'none') {
          this.particle = 'none';
        } else if (['rain', 'snow', 'sakura', 'firefly'].includes(type)) {
          this.particle = type as ParticleType;
        }
        this.updateState({ particle: this.particle });
        break;
      }
    }
  }

  /** UI 指令：NVL模式/窗口/侧边头像 */
  private applyUICommand(node: CommandNode): void {
    const { kind, args } = node;

    switch (kind) {
      case 'nvl': {
        const mode = args[0];
        if (mode === 'on') {
          this.nvlMode = true;
        } else if (mode === 'off') {
          this.nvlMode = false;
          this.nvlBlocks = [];
        } else if (mode === 'clear') {
          this.nvlBlocks = [];
        }
        this.updateState({
          nvlMode: this.nvlMode,
          nvlBlocks: this.nvlMode ? [...this.nvlBlocks] : undefined,
        });
        break;
      }
      case 'window':
        this.windowVisible = args[0] === 'show';
        break;
      case 'sideimage':
        if (args[0] === 'off' || args[0] === 'none') {
          this.sideImage = undefined;
        } else {
          this.sideImage = args[0];
        }
        this.updateState({ sideImage: this.sideImage });
        break;
    }
  }

  /** 元指令：成就/CG/物品栏/限时选项/视频/历史/调用/返回/结局/暂停 */
  private applyMetaCommand(node: CommandNode): void {
    const { kind, args } = node;

    switch (kind) {
      case 'achievement': {
        const id = args[0];
        if (id && !this.triggeredAchievements.includes(id)) {
          this.triggeredAchievements.push(id);
          this.updateState({ achievementTriggered: [id] });
        }
        break;
      }
      case 'cg':
        this.cgId = args[0];
        this.updateState({ cgId: args[0] });
        break;
      case 'inventory': {
        const action = args[0]; // add / remove
        const item = args[1];
        const count = parseInt(args[2] || '1', 10);
        if (item) {
          if (action === 'add') {
            this.inventory[item] = (this.inventory[item] || 0) + count;
            this.vars[`__inv_${item}`] = this.inventory[item];
            this.updateState({
              inventory: { ...this.inventory },
              inventoryChanged: { id: item, action: 'add', count },
            });
          } else if (action === 'remove') {
            this.inventory[item] = Math.max(0, (this.inventory[item] || 0) - count);
            if (this.inventory[item] === 0) {
              delete this.inventory[item];
              delete this.vars[`__inv_${item}`];
            } else {
              this.vars[`__inv_${item}`] = this.inventory[item];
            }
            this.updateState({
              inventory: { ...this.inventory },
              inventoryChanged: { id: item, action: 'remove', count },
            });
          }
        }
        break;
      }
      case 'timedchoice':
        this.pendingTimedChoice = parseFloat(args[0] || '0');
        break;
      case 'video':
        this.videoId = args[0];
        this.updateState({ video: args[0] });
        break;
      case 'history':
        this.recordHistory = args[0] === 'on';
        this.updateState({ recordHistory: this.recordHistory });
        break;
      case 'call':
        this.callStack.push(this.index + 1);
        this.index = this.resolveLabel(args[0]);
        break;
      case 'return': {
        const ret = this.callStack.pop();
        if (ret !== undefined) this.index = ret;
        break;
      }
      // ending 和 pause 在 advanceThrough 中特殊处理，此处无需操作
      case 'ending':
      case 'pause':
        break;
    }
  }
}
