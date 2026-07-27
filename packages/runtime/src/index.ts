import type { Script, SceneState, CharacterOnStage } from '@vn-lite/shared';

/**
 * 运行时引擎：消费解析后的 Script，产出 SceneState 供渲染层消费。
 *
 * 设计要点：
 * - 引擎只管"推进逻辑"（命令执行、跳转、分支、结局），不碰渲染。
 * - 渲染层（DOM / PixiJS）订阅 SceneState 即可，二者解耦。
 * - advance() 会一直执行命令/跳转/label，直到遇到 dialogue/choice/ending 才停下返回。
 *   这意味着一串舞台指令（换背景、出立绘）会在一次推进里连续执行，玩家只看到最终画面。
 * - 状态采用不可变更新：每次返回给渲染层的是新对象引用，
 *   这样 React 的 useState 才能检测到变化并重渲染。
 */
export class Engine {
  private script: Script;
  private index = 0;
  private state: SceneState;

  constructor(script: Script) {
    this.script = script;
    this.state = { title: script.title, characters: [], ended: false };
  }

  /** 从当前位置推进，直到遇到 dialogue/choice/ending 或脚本结束 */
  advance(): SceneState {
    if (this.state.ended) return this.state;

    let state = this.state;
    while (this.index < this.script.nodes.length) {
      const node = this.script.nodes[this.index];

      if (node.type === 'label') {
        this.index++;
        continue;
      }
      if (node.type === 'jump') {
        this.index = this.resolveLabel(node.target);
        continue;
      }
      if (node.type === 'command') {
        state = this.applyCommand(state, node.kind, node.args);
        this.index++;
        if (node.kind === 'ending') {
          state = { ...state, ended: true, endingText: state.dialogue?.text ?? '' };
          this.state = state;
          return state;
        }
        continue;
      }
      if (node.type === 'dialogue') {
        state = { ...state, dialogue: { speaker: node.speaker, text: node.text } };
        this.state = state;
        this.index++;
        return state;
      }
      if (node.type === 'choice') {
        state = { ...state, choices: node.options };
        this.state = state;
        this.index++;
        return state;
      }
      this.index++;
    }

    // 跑到脚本末尾，视为结局
    state = { ...state, ended: true, endingText: state.dialogue?.text ?? '' };
    this.state = state;
    return state;
  }

  /** 玩家选择某个选项 */
  choose(optionIndex: number): SceneState {
    const choices = this.state.choices;
    if (!choices || optionIndex < 0 || optionIndex >= choices.length) return this.state;
    const target = choices[optionIndex].target;
    this.state = { ...this.state, choices: undefined };
    this.index = this.resolveLabel(target);
    return this.advance();
  }

  getState(): SceneState {
    return this.state;
  }

  /** 回到开头重玩 */
  restart(): SceneState {
    this.index = 0;
    this.state = { title: this.script.title, characters: [], ended: false };
    return this.advance();
  }

  // ===== 存档 / 读档（基于场景指针 + 状态快照） =====
  save(): string {
    return JSON.stringify({ index: this.index, state: this.state });
  }

  load(data: string): SceneState {
    const obj = JSON.parse(data);
    this.index = obj.index;
    this.state = obj.state;
    return { ...this.state };
  }

  private resolveLabel(name: string): number {
    const i = this.script.labels[name];
    if (i === undefined) throw new Error(`未知跳转目标: ${name}`);
    return i;
  }

  /** 纯函数：根据指令派生新状态，不修改入参 */
  private applyCommand(state: SceneState, kind: string, args: string[]): SceneState {
    switch (kind) {
      case 'bg':
        return { ...state, background: args[0] };
      case 'bgm':
        return { ...state, bgm: args[0] };
      case 'char': {
        const [id, expression = 'default', position = 'center'] = args;
        const arr = state.characters;
        const idx = arr.findIndex((c) => c.id === id);
        const ch: CharacterOnStage = { id, expression, position: position as CharacterOnStage['position'] };
        const characters = idx >= 0
          ? arr.map((c) => (c.id === id ? ch : c))
          : [...arr, ch];
        return { ...state, characters };
      }
      case 'clear': {
        const what = args[0];
        if (what === 'bg') return { ...state, background: undefined };
        return { ...state, characters: [] };
      }
      default:
        return state;
    }
  }
}
