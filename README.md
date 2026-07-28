# VN-Lite

轻量级 Web 端视觉小说引擎 + 编辑器，Ren'Py 启发的文本 DSL，零外部资源依赖。

打开浏览器就写，像写小说一样创作互动叙事——支持变量、条件分支、循环、持久化存档、CG 图鉴、成就系统、粒子特效、国际化等完整功能。

## 截图

| 编辑器 | 播放器主菜单 | 游戏内对话 |
|--------|-------------|-----------|
| ![编辑器](docs/screenshots/editor.png) | ![主菜单](docs/screenshots/main-menu.png) | ![游戏内](docs/screenshots/gameplay.png) |

[![CI](https://github.com/Pasukalu/vn-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/Pasukalu/vn-lite)
![Tests](https://img.shields.io/badge/tests-323%20passed-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Deploy](https://github.com/Pasukalu/vn-lite/actions/workflows/deploy.yml/badge.svg)

## 功能概览

### 引擎核心
- **文本 DSL 脚本语言** — 变量、条件分支（if/elif/else）、循环（while）、子程序调用（@call/@return）、跳转锚点
- **表达式引擎** — 算术运算、比较运算、逻辑运算、文本插值 `{var}`
- **内置函数** — `random(min,max)`、`len(str)`、`upper(str)`、`lower(str)`、`abs(n)`、`floor(n)`、`ceil(n)`
- **持久化变量** — `persistent.var` 跨周目保存，支持成就/CG 解锁追踪

### 叙事系统
- **角色立绘** — 表情系统、位置控制（left/center/right）、入场动画、角色变换（scale/alpha/x/y/rotate）
- **背景场景** — 8 种内置背景、场景过渡效果（dissolve/fade/slide/wipe/blinds/pixellate）
- **NVL 旁白模式** — 累积式文本显示，适合长段旁白
- **富文本格式** — `{b}加粗{/b}`、`{i}斜体{/i}`、`{color=#hex}颜色{/color}`、`{size=N}字号{/size}`、`{s}震动{/s}`
- **打字机效果** — 可调速度，点击跳过

### 游戏系统
- **物品栏** — `@inventory add/remove` 物品管理，实时显示
- **限时选项** — `@timedchoice` 倒计时选择，超时自动选择
- **文本输入** — `@input` 玩家输入姓名/回答，支持持久化存储
- **粒子/天气特效** — 雨、雪、樱花、萤火虫
- **侧边头像** — `@sideimage` 对话框旁显示角色半身像
- **屏幕特效** — 震动（@shake）、闪光（@flash）、窗口显隐（@window）
- **图片覆盖层** — `@show/@hide` 显示信件、手机、照片等道具图

### 音频系统
- **三通道音频** — BGM（背景音乐）、SFX（音效）、Voice（语音）
- **独立音量控制** — 设置面板实时调节
- **Web Audio API** — 纯代码生成音色，零外部音频文件

### UI 系统（Ren'Py 风格）
- **主菜单** — 极简设计，开始/继续/额外内容/设置，展示 @meta 元数据
- **对话框** — 半透明磨砂背景，金色说话人标签
- **快捷菜单** — 自动播放、跳过、存档、读档、设置、历史
- **设置面板** — BGM/SFX/Voice 音量、文字速度、自动播放速度、全屏、界面语言切换
- **存档/读档** — 多槽位存档（localStorage 持久化）、自动存档、快速存档、Canvas 缩略图
- **历史回顾** — 已读对话回看
- **CG 图鉴** — 解锁的 CG 缩略图画廊
- **成就系统** — 成就解锁通知 + 成就列表
- **额外内容** — 结局回顾、游玩统计（次数/时长/步数）
- **开发者控制台** — Shift+D 切换，查看变量/持久化/物品栏
- **国际化（i18n）** — 内置中英文切换，所有 UI 文本可翻译

### 商业化特性
- **游戏元数据** — `@meta` 指令定义作者、版本、描述、标签、封面
- **存档缩略图** — Canvas API 生成场景快照，存档面板可视化预览
- **增强转场效果** — GPU 加速 CSS 动画（dissolve/fade/slide/zoom/wipe/blinds/pixellate）
- **包体积优化** — React.lazy 懒加载 + manualChunks 代码分割，播放器页面 ~285KB
- **一键导出** — Vite 插件打包完整引擎为 IIFE，导出独立 HTML 离线可玩
- **性能优化** — React.memo 组件记忆化、useMemo/useCallback 稳定引用、虚拟列表、LRU 富文本缓存
- **E2E 测试** — Playwright 端到端测试覆盖编辑器、播放器、完整游戏流程（31 个用例）
- **响应式设计** — 移动端/平板自适应布局
- **错误边界** — 优雅的错误处理与恢复

### 编辑器
- **CodeMirror 代码编辑器** — 自定义 DSL 语法高亮
- **工具栏快捷插入** — 一键插入指令模板
- **实时预览** — 编辑器与播放器共享 `@vn-lite/runtime`，所见即所得
- **素材库面板** — 背景预览、角色立绘、BGM 列表
- **一键发布** — 脚本编码到 URL hash，生成可分享链接（零后端）
- **导出单 HTML** — 离线可玩的独立 HTML 文件

## 架构

```
vn-lite/
├─ apps/
│  └─ web/                  # React 前端（编辑器 + 播放器）
│     ├─ src/
│     │   ├─ Editor.tsx         # 编辑器（CodeMirror + 预览 + 素材库）
│     │   ├─ Player.tsx         # 全屏播放器（主菜单 + 游戏 + 所有 UI 面板）
│     │   ├─ Preview.tsx        # 编辑器内嵌预览组件
│     │   ├─ MainMenu.tsx       # 主菜单（@meta 元数据展示）
│     │   ├─ SettingsPanel.tsx  # 设置面板（含语言切换）
│     │   ├─ SaveLoadPanel.tsx  # 存档/读档面板（含缩略图）
│     │   ├─ HistoryPanel.tsx   # 历史回顾
│     │   ├─ QuickMenu.tsx      # 快捷菜单
│     │   ├─ CGGallery.tsx      # CG 图鉴
│     │   ├─ AchievementsPanel.tsx # 成就面板
│     │   ├─ ExtrasMenu.tsx     # 额外内容菜单
│     │   ├─ RichText.tsx       # 富文本渲染
│     │   ├─ i18n.ts            # 国际化翻译系统
│     │   ├─ thumbnail.ts       # Canvas 存档缩略图生成
│     │   ├─ assets.ts          # 内置素材库（SVG/渐变生成）
│     │   ├─ hooks/             # 自定义 Hooks（P1 重构）
│     │   │   ├─ useGameEngine.ts    # 游戏引擎状态管理
│     │   │   ├─ useGameEffects.ts   # 游戏效果与副作用
│     │   │   ├─ useAudioSync.ts     # 音频同步
│     │   │   └─ useKeyboardShortcuts.ts # 键盘快捷键
│     │   ├─ components/        # 独立组件（P1 重构 + P4 性能优化）
│     │   │   ├─ DevConsole.tsx      # 开发者控制台
│     │   │   ├─ InputDialog.tsx     # 文本输入对话框
│     │   │   ├─ StageParts.tsx      # memo 化舞台子组件（性能优化）
│     │   │   └─ LoadingScreen.tsx   # 加载动画组件
│     │   ├─ hooks/
│     │   │   ├─ useVirtualList.ts   # 虚拟列表（长列表性能优化）
│     │   ├─ audio/             # 音频模块（P1 重构）
│     │   │   ├─ synthesizers.ts     # Web Audio 音色合成
│     │   │   └─ utils.ts            # 音频工具函数
│     │   ├─ styles/            # CSS 模块化（P1 重构）
│     │   │   ├─ editor.css          # 编辑器样式
│     │   │   ├─ player.css          # 播放器样式
│     │   │   ├─ panels.css          # 面板通用样式
│     │   │   └─ effects.css         # 转场/特效样式
│     │   ├─ useAudio.ts        # 音频系统 Hook
│     │   ├─ useSettings.ts     # 设置持久化 Hook
│     │   ├─ useSaveSlots.ts    # 存档槽位 Hook
│     │   ├─ usePersistent.ts   # 持久化数据 Hook
│     │   ├─ useTypewriter.ts   # 打字机效果 Hook
│     │   ├─ sample.ts          # 示例脚本
│     │   ├─ publish.ts         # 分享链接编码/解码
│     │   └─ export.ts          # 导出独立 HTML
├─ packages/
│  ├─ shared/               # 类型定义（前后端共享）
│  ├─ script/               # 脚本解析器（文本 DSL → 节点图）
│  └─ runtime/              # 运行时引擎（状态机 + 分支 + 存档）
│     └─ src/
│        ├─ engine.ts           # 引擎核心（P1 拆分自 index.ts）
│        └─ expr/               # 表达式引擎（P1 拆分）
│           ├─ tokenizer.ts         # 词法分析器
│           ├─ evaluator.ts         # 表达式求值
│           └─ interpolate.ts       # 文本插值
├─ e2e/                        # E2E 端到端测试（Playwright）
│  ├─ editor.spec.ts              # 编辑器测试（10 个）
│  ├─ player.spec.ts              # 播放器测试（10 个）
│  └─ game-flow.spec.ts           # 完整游戏流程测试（11 个）
├─ playwright.config.ts        # Playwright 配置
└─ pnpm-workspace.yaml
```

核心约束：编辑器预览与播放器共享同一个 `@vn-lite/runtime` Engine 类——"所见即所得"由架构保证。

## 脚本语法

### 基础指令

```
@title 标题                         设置作品标题
@meta author <name>                 设置作者
@meta version <ver>                 设置版本
@meta description <text>            设置描述
@meta tags <tag1,tag2,...>          设置标签
@meta year <year>                   设置年份
@meta cover <url>                   设置封面
@define character id 名称 #色值      定义角色
@define achievement id 名称 描述     定义成就
@define cg id 名称                   定义 CG 图鉴条目
@bg <id> [:dissolve 0.5]            设置背景（可带过渡效果）
@scene <id> [:fade 1.0]             场幕切换（清场+换背景+过渡）
@bgm <id>                           播放 BGM
@sfx <id>                           播放音效
@voice <id>                         播放语音
@stop [bgm|sfx|voice|all]           停止音频
@char <id> <表情> <位置> [:过渡]     显示/更新立绘
@clear [char|bg|all]                清除舞台
```

### 叙事指令

```
@show <id> [位置]                   显示图片覆盖层
@hide <id>                          隐藏图片覆盖层
@shake                              屏幕震动
@flash                              闪光效果
@pause <秒>                         暂停（自动继续）
@nvl on|off|clear                   NVL 旁白模式
@window show|hide                   对话框显隐
@ending                             标记结局
@history on|off                     控制历史记录
@call <label>                       调用子程序
@return                             从子程序返回
```

### 游戏系统指令

```
@input <var> "提示" ["默认值"]       文本输入
@input persistent.<var> "提示"       持久化文本输入
@particle rain|snow|sakura|firefly|off  粒子/天气效果
@weather rain|snow|clear             天气效果（同 @particle）
@sideimage <char_id>                设置侧边头像
@sideimage off                      清除侧边头像
@inventory add <item> [count]       添加物品
@inventory remove <item> [count]    移除物品
@timedchoice <秒>                   设置下一个选项的倒计时
@transform <char_id> <prop> <value> 角色变换（scale/alpha/x/y/rotate）
@video <id>                         播放视频
@achievement <id>                   触发成就
@cg <id>                            标记当前 CG（解锁图鉴）
```

### 变量与流程控制

```
$ var = expression                  变量赋值
$ persistent.var = expression       持久化变量赋值（跨周目保存）
if condition                        条件块开始
elif condition                      否则如果
else                                否则
endif                               条件块结束
while condition                     循环块开始
endwhile                            循环块结束
```

### 跳转与选项

```
#<label>                             定义跳转锚点
-> <label>                           无条件跳转
- 选项文本 -> label [if condition]    选项（连续多行合并，可带条件）
角色名: 台词                          带说话人的台词（支持 {var} 插值）
纯文本行                              无说话人的台词
// 注释                              单行注释
```

### 富文本标签

```
{b}加粗{/b}                          加粗
{i}斜体{/i}                          斜体
{color=#ff0000}红色{/color}          指定颜色
{size=20}大字{/size}                 指定字号
{s}震动{/s}                          震动效果
```

### 内置函数

```
random(min, max)                     随机整数
len(str)                             字符串长度
upper(str) / lower(str)             大小写转换
abs(n) / floor(n) / ceil(n)         数学函数
```

## 开发

```bash
pnpm install              # 安装依赖
pnpm dev                  # 启动开发服务器
pnpm test                 # 运行单元测试（292 个用例）
pnpm test:watch           # 监听模式
pnpm test:e2e             # 运行 E2E 端到端测试（31 个用例）
pnpm test:e2e:ui          # E2E 测试可视化界面
pnpm test:all             # 运行全部测试（单元 + E2E）
pnpm build:web            # 构建生产版本
```

### 键盘快捷键（播放器内）

| 按键 | 功能 |
|------|------|
| Space / Enter | 推进对话 |
| A | 切换自动播放 |
| S | 切换跳过模式 |
| Ctrl+S | 快速存档 |
| ↑ / Backspace | 回退 |
| Shift+D | 开发者控制台 |

## 测试

### 单元测试（Vitest）

核心逻辑（脚本解析器 + 运行时引擎）由 Vitest 单元测试覆盖，共 292 个用例：

- `packages/script/src/parser.test.ts` — 112 个：指令解析、台词识别、选项合并、标签映射、条件分支、while 循环、文本输入、持久化变量、成就/CG 定义、@meta 元数据、完整脚本
- `packages/runtime/src/engine.test.ts` — 180 个：状态推进、指令执行、跳转分支、结局判定、不可变性、存档读档、重玩、while 循环执行、输入处理、粒子效果、物品栏、限时选项、角色变换、内置函数、边界情况

### E2E 端到端测试（Playwright）

完整用户流程由 Playwright E2E 测试覆盖，共 31 个用例：

- `e2e/editor.spec.ts` — 10 个：编辑器加载、工具栏插入、实时预览、素材库、发布功能、语法错误处理、移动端标签切换
- `e2e/player.spec.ts` — 10 个：主菜单、对话推进、选项选择、存档/读档、设置面板、历史回顾、快捷菜单、自动播放、返回菜单
- `e2e/game-flow.spec.ts` — 11 个：NVL 模式、粒子特效、输入对话框、选项分支、限时选项、物品栏、回退、完整通关、重新开始、键盘快捷键、控制台无错误

### CI/CD

CI 通过 GitHub Actions 自动运行单元测试 + E2E 测试 + 构建（`.github/workflows/ci.yml`）：
- `test` job — Vitest 单元测试 + Vite 构建
- `e2e` job — Playwright 端到端测试（含浏览器安装 + 测试报告上传）

## 技术栈

- **Monorepo** — pnpm workspaces
- **前端** — React 18 + TypeScript + Vite
- **代码编辑器** — CodeMirror 6
- **测试** — Vitest（单元）+ Playwright（E2E）
- **CI/CD** — GitHub Actions
- **音频** — Web Audio API
- **素材** — 纯代码生成（SVG + CSS 渐变），零外部资源依赖

## License

MIT
