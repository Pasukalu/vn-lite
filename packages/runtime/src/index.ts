import type {
  Script, SceneState, CharacterOnStage, ScriptNode,
  CommandNode, IfNode, ChoiceOption, HistoryEntry, CharacterDef,
  TransitionType, NvlBlock, ScreenImage, PersistentData
} from '@vn-lite/shared';

// ===== 表达式求值器（安全，无 eval） =====

type Token = { type: 'num' | 'str' | 'id' | 'op' | 'bool'; value: any };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    // 数字
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1]))) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) num += expr[i++];
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    // 字符串
    if (ch === '"' || ch === "'") {
      const quote = ch; i++;
      let str = '';
      while (i < expr.length && expr[i] !== quote) str += expr[i++];
      i++; // 跳过结束引号
      tokens.push({ type: 'str', value: str });
      continue;
    }
    // 标识符 / 布尔值
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      if (id === 'true' || id === 'false') {
        tokens.push({ type: 'bool', value: id === 'true' });
      } else {
        tokens.push({ type: 'id', value: id });
      }
      continue;
    }
    // 多字符运算符
    const two = expr.slice(i, i + 2);
    if (['>=', '<=', '==', '!=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    // 单字符运算符（含逗号，用于函数参数分隔）
    if ('+-*/%><!().,'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    i++; // 跳过未知字符
  }
  return tokens;
}

/** 递归下降解析器求值表达式 */
class ExprEvaluator {
  private tokens: Token[];
  private pos = 0;
  private vars: Record<string, any>;
  private persistent: Record<string, any>;

  constructor(tokens: Token[], vars: Record<string, any>, persistent: Record<string, any>) {
    this.tokens = tokens;
    this.vars = vars;
    this.persistent = persistent;
  }

  static eval(expr: string, vars: Record<string, any>, persistent: Record<string, any> = {}): any {
    const tokens = tokenize(expr);
    if (tokens.length === 0) return undefined;
    const ev = new ExprEvaluator(tokens, vars, persistent);
    return ev.parseExpr();
  }

  private peek(): Token | undefined { return this.tokens[this.pos]; }
  private next(): Token | undefined { return this.tokens[this.pos++]; }

  private parseExpr(): any { return this.parseOr(); }

  private parseOr(): any {
    let left = this.parseAnd();
    while (this.peek()?.value === '||') {
      this.next();
      const right = this.parseAnd();
      left = left || right;
    }
    return left;
  }

  private parseAnd(): any {
    let left = this.parseEq();
    while (this.peek()?.value === '&&') {
      this.next();
      const right = this.parseEq();
      left = left && right;
    }
    return left;
  }

  private parseEq(): any {
    let left = this.parseCmp();
    while (this.peek()?.value === '==' || this.peek()?.value === '!=') {
      const op = this.next()!.value;
      const right = this.parseCmp();
      left = op === '==' ? left === right : left !== right;
    }
    return left;
  }

  private parseCmp(): any {
    let left = this.parseAdd();
    while (['>', '<', '>=', '<='].includes(this.peek()?.value)) {
      const op = this.next()!.value;
      const right = this.parseAdd();
      switch (op) {
        case '>': left = left > right; break;
        case '<': left = left < right; break;
        case '>=': left = left >= right; break;
        case '<=': left = left <= right; break;
      }
    }
    return left;
  }

  private parseAdd(): any {
    let left = this.parseMul();
    while (this.peek()?.value === '+' || this.peek()?.value === '-') {
      const op = this.next()!.value;
      const right = this.parseMul();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseMul(): any {
    let left = this.parseUnary();
    while (['*', '/', '%'].includes(this.peek()?.value)) {
      const op = this.next()!.value;
      const right = this.parseUnary();
      switch (op) {
        case '*': left = left * right; break;
        case '/': left = left / right; break;
        case '%': left = left % right; break;
      }
    }
    return left;
  }

  private parseUnary(): any {
    if (this.peek()?.value === '!') { this.next(); return !this.parseUnary(); }
    if (this.peek()?.value === '-') { this.next(); return -this.parseUnary(); }
    return this.parsePrimary();
  }

  private parsePrimary(): any {
    const tok = this.next();
    if (!tok) return undefined;
    if (tok.type === 'num' || tok.type === 'str' || tok.type === 'bool') return tok.value;
    if (tok.type === 'id') {
      // 检查是否是 persistent.xxx
      if (tok.value === 'persistent' && this.peek()?.value === '.') {
        this.next(); // 消费 '.'
        const varTok = this.next();
        if (varTok?.type === 'id') {
          return this.persistent[varTok.value] ?? 0;
        }
        return undefined;
      }
      // 检查是否是函数调用
      if (this.peek()?.value === '(') {
        this.next(); // 消费 '('
        const args: any[] = [];
        if (this.peek()?.value !== ')') {
          args.push(this.parseExpr());
          while (this.peek()?.value === ',') {
            this.next();
            args.push(this.parseExpr());
          }
        }
        if (this.peek()?.value === ')') this.next();
        return this.callFunction(tok.value, args);
      }
      return this.vars[tok.value] ?? 0;
    }
    if (tok.value === '(') {
      const val = this.parseExpr();
      if (this.peek()?.value === ')') this.next();
      return val;
    }
    return undefined;
  }

  /** 内置函数调用 */
  private callFunction(name: string, args: any[]): any {
    switch (name) {
      case 'random': {
        const min = args[0] ?? 0;
        const max = args[1] ?? 100;
        return Math.floor(Math.random() * (max - min + 1)) + min;
      }
      case 'len':
        return args[0] != null ? String(args[0]).length : 0;
      case 'upper':
        return args[0] != null ? String(args[0]).toUpperCase() : '';
      case 'lower':
        return args[0] != null ? String(args[0]).toLowerCase() : '';
      case 'abs':
        return Math.abs(args[0] ?? 0);
      case 'floor':
        return Math.floor(args[0] ?? 0);
      case 'ceil':
        return Math.ceil(args[0] ?? 0);
      case 'round':
        return Math.round(args[0] ?? 0);
      case 'min':
        return Math.min(...args);
      case 'max':
        return Math.max(...args);
      case 'str':
        return args[0] != null ? String(args[0]) : '';
      case 'int':
        return parseInt(args[0] ?? '0', 10);
      case 'has_item': {
        // has_item("item_id") - 检查物品栏是否有该物品
        return this.vars[`__inv_${args[0]}`] ? 1 : 0;
      }
      default:
        return undefined;
    }
  }
}

// ===== 文本插值 =====

/** 将 {var} 和 {persistent.var} 替换为变量值 */
function interpolate(text: string, vars: Record<string, any>, persistent: Record<string, any>): string {
  return text.replace(/\{(persistent\.)?(\w+)\}/g, (_, isPersist, name) => {
    const val = isPersist ? persistent[name] : vars[name];
    return val !== undefined ? String(val) : `{${isPersist ? 'persistent.' : ''}${name}}`;
  });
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
  private particle: import('@vn-lite/shared').ParticleType = 'none';
  private sideImage: string | undefined;
  private inventory: Record<string, number> = {};
  private pendingTimedChoice: number | undefined;
  private videoId: string | undefined;
  private whileLoopContext: { node: import('@vn-lite/shared').WhileNode; bodyIndex: number } | null = null;

  constructor(script: Script, persistentVars?: Record<string, any>) {
    this.script = script;
    this.persistent = persistentVars ?? {};
    this.state = {
      title: script.title,
      characters: [],
      ended: false,
      recordHistory: true,
      images: [],
    };
  }

  /** 从当前位置推进，直到遇到 dialogue/choice/ending/pause 或脚本结束 */
  advance(): SceneState {
    if (this.state.ended) return this.state;

    const result = this.advanceThrough(this.script.nodes, this.index);

    if (result.ended) {
      this.state = { ...this.state, ended: true, endingText: this.state.dialogue?.text ?? '' };
      return this.state;
    }

    if (result.newIndex !== undefined) {
      this.index = result.newIndex;
    }

    return this.state;
  }

  /**
   * 推进节点序列，处理 if 块的递归执行。
   * 从全局 this.index 开始推进，直到遇到停止点。
   *
   * @param nodes       要遍历的节点列表（主脚本或 if 分支体）
   * @param startIndex  起始索引
   * @param isMainScript 是否为主脚本（true=到末尾视为结局；false=到末尾正常返回）
   */
  private advanceThrough(nodes: ScriptNode[], startIndex: number, isMainScript = true): {
    ended: boolean;
    newIndex?: number;
  } {
    let i = startIndex;

    while (i < nodes.length) {
      const node = nodes[i];

      if (node.type === 'label') { i++; continue; }

      if (node.type === 'jump') {
        const target = this.resolveLabel(node.target);
        i = target;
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
        this.state = {
          ...this.state,
          inputRequest: {
            variable: node.variable,
            prompt: node.prompt,
            defaultValue: node.defaultValue,
            persistent: node.persistent,
          },
        };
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
          this.state = { ...this.state, ended: true, endingText: this.state.dialogue?.text ?? '' };
          return { ended: true };
        }
        if (node.kind === 'pause') {
          this.index = i;
          this.state = { ...this.state, pause: parseFloat(node.args[0] || '1') };
          return { ended: false, newIndex: i };
        }
        continue;
      }

      if (node.type === 'dialogue') {
        const text = interpolate(node.text, this.vars, this.persistent);
        const speaker = node.speaker ? interpolate(node.speaker, this.vars, this.persistent) : undefined;

        if (this.nvlMode) {
          // NVL 模式：累积文本
          this.nvlBlocks = [...this.nvlBlocks, { speaker, text }];
          this.state = {
            ...this.state,
            dialogue: { speaker, text },
            nvlMode: true,
            nvlBlocks: [...this.nvlBlocks],
            recordHistory: this.recordHistory,
            windowVisible: this.windowVisible,
          };
        } else {
          this.state = {
            ...this.state,
            dialogue: { speaker, text },
            nvlMode: false,
            recordHistory: this.recordHistory,
            windowVisible: this.windowVisible,
          };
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
        this.state = { ...this.state, choices: options, timedChoice };
        this.index = i + 1;
        return { ended: false, newIndex: i + 1 };
      }

      i++; this.index = i;
    }

    if (isMainScript) {
      this.state = { ...this.state, ended: true, endingText: this.state.dialogue?.text ?? '' };
      return { ended: true };
    }
    return { ended: false };
  }

  /** 玩家选择某个选项 */
  choose(optionIndex: number): SceneState {
    const choices = this.state.choices;
    if (!choices || optionIndex < 0 || optionIndex >= choices.length) return this.state;
    const target = choices[optionIndex].target;
    this.state = { ...this.state, choices: undefined, timedChoice: undefined };
    // 选择选项时清除 NVL 累积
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
    this.state = { ...this.state, inputRequest: undefined };
    return this.advance();
  }

  /** 限时选项超时：自动选择第一个选项（或无选项时跳过） */
  timedChoiceTimeout(): SceneState {
    const choices = this.state.choices;
    this.state = { ...this.state, timedChoice: undefined };
    if (choices && choices.length > 0) {
      return this.choose(0);
    }
    return this.advance();
  }

  /** 获取物品栏 */
  getInventory(): Record<string, number> {
    return { ...this.inventory };
  }

  getState(): SceneState { return this.state; }
  getVars(): Record<string, any> { return { ...this.vars }; }
  getPersistent(): Record<string, any> { return { ...this.persistent }; }
  getHistory(): HistoryEntry[] { return [...this.history]; }
  getCharacters(): Record<string, CharacterDef> { return { ...this.script.characters }; }
  getAchievements(): Record<string, any> { return { ...this.script.achievements }; }
  getCGs(): Record<string, string> { return { ...this.script.cgs }; }
  getTriggeredAchievements(): string[] { return [...this.triggeredAchievements]; }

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
    this.state = {
      title: this.script.title,
      characters: [],
      ended: false,
      recordHistory: true,
      images: [],
      particle: 'none',
      inventory: {},
    };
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

  private resolveLabel(name: string): number {
    const i = this.script.labels[name];
    if (i === undefined) throw new Error(`未知跳转目标: ${name}`);
    return i;
  }

  /** 执行指令，更新状态 */
  private applyCommand(node: CommandNode): void {
    const { kind, args, transition, transitionDuration } = node;
    const dur = transitionDuration ?? 0.5;

    switch (kind) {
      case 'bg': {
        const t = transition ? { type: transition, duration: dur, target: 'bg' as const } : undefined;
        this.state = { ...this.state, background: args[0], transition: t };
        break;
      }
      case 'scene': {
        const t = transition ? { type: transition, duration: dur, target: 'scene' as const } : undefined;
        this.state = { ...this.state, background: args[0], characters: [], transition: t };
        break;
      }
      case 'bgm':
        this.state = { ...this.state, bgm: args[0] };
        break;
      case 'sfx':
        this.state = { ...this.state, sfx: args[0] };
        break;
      case 'voice':
        this.state = { ...this.state, voice: args[0] };
        break;
      case 'stop': {
        const what = args[0] || 'all';
        if (what === 'bgm' || what === 'all') this.state = { ...this.state, bgm: undefined };
        if (what === 'sfx' || what === 'all') this.state = { ...this.state, sfx: undefined };
        if (what === 'voice' || what === 'all') this.state = { ...this.state, voice: undefined };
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
        this.state = { ...this.state, characters, transition: t };
        break;
      }
      case 'clear': {
        const what = args[0];
        if (what === 'bg') this.state = { ...this.state, background: undefined };
        else if (what === 'all') this.state = { ...this.state, background: undefined, characters: [] };
        else this.state = { ...this.state, characters: [] };
        break;
      }
      case 'shake':
        this.state = { ...this.state, effect: 'shake' };
        break;
      case 'flash':
        this.state = { ...this.state, effect: 'flash' };
        break;
      case 'pause':
        break;
      case 'history':
        this.recordHistory = args[0] === 'on';
        this.state = { ...this.state, recordHistory: this.recordHistory };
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
      case 'show': {
        // @show <id> [position]
        const [id, position = 'center'] = args;
        const img: ScreenImage = { id, position: position as ScreenImage['position'] };
        const existing = this.images.findIndex((im) => im.id === id);
        if (existing >= 0) {
          this.images = this.images.map((im) => (im.id === id ? img : im));
        } else {
          this.images = [...this.images, img];
        }
        this.state = { ...this.state, images: [...this.images] };
        break;
      }
      case 'hide': {
        const [id] = args;
        this.images = this.images.filter((im) => im.id !== id);
        this.state = { ...this.state, images: [...this.images] };
        break;
      }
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
        this.state = {
          ...this.state,
          nvlMode: this.nvlMode,
          nvlBlocks: this.nvlMode ? [...this.nvlBlocks] : undefined,
        };
        break;
      }
      case 'window': {
        this.windowVisible = args[0] === 'show';
        break;
      }
      case 'achievement': {
        const id = args[0];
        if (id && !this.triggeredAchievements.includes(id)) {
          this.triggeredAchievements.push(id);
          this.state = { ...this.state, achievementTriggered: [id] };
        }
        break;
      }
      case 'cg': {
        this.cgId = args[0];
        this.state = { ...this.state, cgId: args[0] };
        break;
      }
      case 'particle':
      case 'weather': {
        const type = args[0] as string;
        if (type === 'off' || type === 'clear' || type === 'none') {
          this.particle = 'none';
        } else if (['rain', 'snow', 'sakura', 'firefly'].includes(type)) {
          this.particle = type as import('@vn-lite/shared').ParticleType;
        }
        this.state = { ...this.state, particle: this.particle };
        break;
      }
      case 'sideimage': {
        if (args[0] === 'off' || args[0] === 'none') {
          this.sideImage = undefined;
        } else {
          this.sideImage = args[0];
        }
        this.state = { ...this.state, sideImage: this.sideImage };
        break;
      }
      case 'inventory': {
        const action = args[0]; // add / remove
        const item = args[1];
        const count = parseInt(args[2] || '1', 10);
        if (item) {
          if (action === 'add') {
            this.inventory[item] = (this.inventory[item] || 0) + count;
            // 同时设置为变量，以便在表达式中使用 has_item()
            this.vars[`__inv_${item}`] = this.inventory[item];
            this.state = {
              ...this.state,
              inventory: { ...this.inventory },
              inventoryChanged: { id: item, action: 'add', count },
            };
          } else if (action === 'remove') {
            this.inventory[item] = Math.max(0, (this.inventory[item] || 0) - count);
            if (this.inventory[item] === 0) {
              delete this.inventory[item];
              delete this.vars[`__inv_${item}`];
            } else {
              this.vars[`__inv_${item}`] = this.inventory[item];
            }
            this.state = {
              ...this.state,
              inventory: { ...this.inventory },
              inventoryChanged: { id: item, action: 'remove', count },
            };
          }
        }
        break;
      }
      case 'timedchoice': {
        this.pendingTimedChoice = parseFloat(args[0] || '0');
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
          this.state = { ...this.state, characters };
        }
        break;
      }
      case 'video': {
        this.videoId = args[0];
        this.state = { ...this.state, video: args[0] };
        break;
      }
      case 'ending':
        break;
      default:
        break;
    }
  }
}
