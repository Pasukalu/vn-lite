// 视觉小说脚本节点类型定义
// 这是编辑器与播放器共享的唯一数据模型

// ===== 指令类型 =====
export type CommandKind =
  | 'title' | 'bg' | 'bgm' | 'char' | 'clear' | 'ending'
  | 'sfx' | 'voice' | 'stop' | 'pause' | 'shake' | 'flash'
  | 'show' | 'hide' | 'scene' | 'menu' | 'call' | 'return'
  | 'define' | 'history' | 'nvl' | 'achievement' | 'cg'
  | 'window' | 'input' | 'particle' | 'sideimage' | 'inventory'
  | 'timedchoice' | 'transform' | 'video' | 'weather';

/** 粒子/天气效果类型 */
export type ParticleType = 'rain' | 'snow' | 'sakura' | 'firefly' | 'none';

/** 角色变换属性 */
export interface CharacterTransform {
  /** X 偏移（像素），0 = 默认位置 */
  x?: number;
  /** Y 偏移（像素） */
  y?: number;
  /** 缩放比例，1 = 原始大小 */
  scale?: number;
  /** 透明度 0-1 */
  alpha?: number;
  /** 旋转角度 */
  rotate?: number;
}

/** 过渡效果类型 */
export type TransitionType =
  | 'dissolve' | 'fade' | 'slideleft' | 'slideright'
  | 'slideup' | 'slidedown' | 'zoom' | 'wipe' | 'blinds'
  | 'pixellate' | 'none';

/** 过渡效果类型集合（与 TransitionType 同源，消除重复维护） */
export const TRANSITION_TYPES: ReadonlySet<string> = new Set<string>([
  'dissolve', 'fade', 'slideleft', 'slideright', 'slideup', 'slidedown',
  'zoom', 'wipe', 'blinds', 'pixellate', 'none',
]);

// ===== 脚本节点 =====

/** 台词节点：显示一句话，可带说话人 */
export interface DialogueNode {
  type: 'dialogue';
  text: string;
  speaker?: string;
  /** NVL 模式下不立即清除，而是累积 */
  nvl?: boolean;
}

/** 指令节点：背景/立绘/BGM/清场/结局等舞台操作 */
export interface CommandNode {
  type: 'command';
  kind: CommandKind;
  args: string[];
  raw: string;
  /** 过渡效果（@bg/@scene/@char 可带） */
  transition?: TransitionType;
  /** 过渡时长（秒），默认由渲染层决定 */
  transitionDuration?: number;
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

/** 变量赋值节点：$ var = expression */
export interface AssignNode {
  type: 'assign';
  variable: string;
  expression: string;
  /** 是否为持久化变量（跨周目） */
  persistent?: boolean;
}

/** 条件块节点：if/elif/else */
export interface IfNode {
  type: 'if';
  branches: { condition: string; body: ScriptNode[] }[];
  /** else 分支，无则 undefined */
  elseBody?: ScriptNode[];
}

/** While 循环节点：while condition ... endwhile */
export interface WhileNode {
  type: 'while';
  condition: string;
  body: ScriptNode[];
}

/** 文本输入节点：@input var "提示" "默认值" */
export interface InputNode {
  type: 'input';
  variable: string;
  prompt: string;
  defaultValue?: string;
  /** 是否为持久化变量 */
  persistent?: boolean;
}

export type ScriptNode =
  | DialogueNode
  | CommandNode
  | ChoiceNode
  | LabelNode
  | JumpNode
  | AssignNode
  | IfNode
  | WhileNode
  | InputNode;

/** 解析错误/警告 */
export interface ParseError {
  /** 行号（1-based） */
  line: number;
  /** 错误信息 */
  message: string;
  /** 严重程度 */
  severity: 'error' | 'warning';
}

/** 解析后的完整脚本 */
export interface Script {
  title: string;
  nodes: ScriptNode[];
  labels: Record<string, number>; // label 名 → nodes 下标
  /** 角色定义：id → { name, color } */
  characters: Record<string, CharacterDef>;
  /** 成就定义：id → { name, description, hidden } */
  achievements: Record<string, AchievementDef>;
  /** CG 定义：id → { name } */
  cgs: Record<string, string>;
  /** 游戏元数据（作者、版本、描述等） */
  metadata?: GameMetadata;
  /** 解析错误/警告列表 */
  errors?: ParseError[];
}

/** 游戏元数据（@meta 指令定义） */
export interface GameMetadata {
  /** 作者 */
  author?: string;
  /** 版本号 */
  version?: string;
  /** 作品描述 */
  description?: string;
  /** 默认语言（如 zh-CN, en） */
  language?: string;
  /** 年份 */
  year?: string;
  /** 标签/类型 */
  tags?: string[];
  /** 封面图 ID（对应 assets 中的背景 ID） */
  cover?: string;
}

/** 角色定义 */
export interface CharacterDef {
  name: string;
  color?: string;
}

/** 成就定义 */
export interface AchievementDef {
  name: string;
  description: string;
  hidden?: boolean;
}

// ===== 运行时场景状态（渲染层消费） =====

export interface CharacterOnStage {
  id: string;
  expression: string;
  position: 'left' | 'center' | 'right';
  /** 入场动画状态 */
  entering?: boolean;
  /** 变换属性（缩放、透明度、位移、旋转） */
  transform?: CharacterTransform;
}

export interface ChoiceOption {
  text: string;
  target: string;
  /** 选项显示条件（表达式），满足才显示 */
  condition?: string;
}

/** 音频通道状态 */
export interface AudioState {
  bgm?: string;
  bgmVolume?: number;
  sfx?: string;
  voice?: string;
}

/** 过渡效果描述 */
export interface TransitionState {
  type: TransitionType;
  duration: number;
  /** 触发过渡的属性：bg / char / scene */
  target: 'bg' | 'char' | 'scene';
}

/** 历史记录条目 */
export interface HistoryEntry {
  speaker?: string;
  text: string;
  timestamp: number;
}

/** 屏幕上显示的图片覆盖层 */
export interface ScreenImage {
  id: string;
  position: 'left' | 'center' | 'right' | 'top' | 'bottom';
  z?: number;
}

/** NVL 模式累积的文本块 */
export interface NvlBlock {
  speaker?: string;
  text: string;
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
  /** 当前过渡效果 */
  transition?: TransitionState;
  /** 屏幕特效：shake / flash */
  effect?: 'shake' | 'flash';
  /** 暂停时长（秒），渲染层应等待后自动推进 */
  pause?: number;
  /** 音效（一次性播放） */
  sfx?: string;
  /** 语音 */
  voice?: string;
  /** 是否记录到历史 */
  recordHistory: boolean;
  /** NVL 模式：累积的文本块列表 */
  nvlBlocks?: NvlBlock[];
  /** NVL 模式是否激活 */
  nvlMode?: boolean;
  /** 屏幕图片覆盖层 */
  images?: ScreenImage[];
  /** 刚触发的成就（id 列表，渲染层应弹通知） */
  achievementTriggered?: string[];
  /** 当前 CG id（用于图鉴解锁） */
  cgId?: string;
  /** 对话框是否可见（@window show/hide 控制） */
  windowVisible?: boolean;
  /** 文本输入请求（渲染层应显示输入框） */
  inputRequest?: { variable: string; prompt: string; defaultValue?: string; persistent?: boolean };
  /** 粒子/天气效果 */
  particle?: ParticleType;
  /** 侧边头像（角色 id，显示在对话框旁） */
  sideImage?: string;
  /** 限时选项倒计时（秒），0 或 undefined = 无限制 */
  timedChoice?: number;
  /** 物品栏（物品 id → 数量） */
  inventory?: Record<string, number>;
  /** 物品栏变更通知（刚获得/失去的物品 id） */
  inventoryChanged?: { id: string; action: 'add' | 'remove'; count: number };
  /** 视频播放（视频 id） */
  video?: string;
}

// ===== 设置 =====

/** 支持的语言 */
export type Language = 'zh-CN' | 'en';

export interface GameSettings {
  textSpeed: number;      // 打字速度 ms/字符（0 = 瞬间显示）
  autoSpeed: number;      // 自动播放间隔 ms
  bgmVolume: number;      // 0-100
  sfxVolume: number;      // 0-100
  voiceVolume: number;    // 0-100
  fullscreen: boolean;
  /** 是否跳过已读文本 */
  skipReadText: boolean;
  /** UI 语言 */
  language: Language;
}

export const DEFAULT_SETTINGS: GameSettings = {
  textSpeed: 40,
  autoSpeed: 3000,
  bgmVolume: 70,
  sfxVolume: 80,
  voiceVolume: 90,
  fullscreen: false,
  skipReadText: false,
  language: 'zh-CN',
};

// ===== 持久化数据（跨周目） =====

export interface PersistentData {
  /** 持久化变量 */
  vars: Record<string, any>;
  /** 已解锁的结局文本列表 */
  endings: string[];
  /** 已看到的 CG id 列表 */
  unlockedCGs: string[];
  /** 已解锁的成就 id 列表 */
  unlockedAchievements: string[];
  /** 总游玩次数 */
  playCount: number;
  /** 总游玩时间（秒） */
  totalPlayTime: number;
}
