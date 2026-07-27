// 视觉小说脚本节点类型定义
// 这是编辑器与播放器共享的唯一数据模型

export type CommandKind = 'title' | 'bg' | 'bgm' | 'char' | 'clear' | 'ending';

/** 台词节点：显示一句话，可带说话人 */
export interface DialogueNode {
  type: 'dialogue';
  text: string;
  speaker?: string;
}

/** 指令节点：背景/立绘/BGM/清场/结局等舞台操作 */
export interface CommandNode {
  type: 'command';
  kind: CommandKind;
  args: string[];
  raw: string;
}

export interface ChoiceOption {
  text: string;
  target: string; // 跳转目标 label 名
}

/** 选项节点：连续的 `- 选项 -> label` 合并为一个 */
export interface ChoiceNode {
  type: 'choice';
  options: ChoiceOption[];
}

/** 标签节点：跳转锚点，运行时跳过 */
export interface LabelNode {
  type: 'label';
  name: string;
}

/** 无条件跳转节点 */
export interface JumpNode {
  type: 'jump';
  target: string;
}

export type ScriptNode =
  | DialogueNode
  | CommandNode
  | ChoiceNode
  | LabelNode
  | JumpNode;

/** 解析后的完整脚本 */
export interface Script {
  title: string;
  nodes: ScriptNode[];
  labels: Record<string, number>; // label 名 → nodes 下标
}

// ===== 运行时场景状态（渲染层消费） =====

export interface CharacterOnStage {
  id: string;
  expression: string;
  position: 'left' | 'center' | 'right';
}

export interface SceneState {
  title: string;
  background?: string;
  bgm?: string;
  characters: CharacterOnStage[];
  dialogue?: { speaker?: string; text: string };
  choices?: ChoiceOption[];
  ended: boolean;
  endingText?: string;
}
