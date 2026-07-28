# Changelog

本文件记录 VN-Lite 项目的所有版本变更。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.0.0] - 2026-07-28

商业化级别发布。从零搭建的轻量级 Web 端视觉小说引擎 + 编辑器，Ren'Py 启发的文本 DSL，零外部资源依赖。

### 新增

#### 引擎核心
- 文本 DSL 脚本语言：变量、条件分支（if/elif/else）、循环（while）、子程序调用（@call/@return）、跳转锚点
- 表达式引擎：算术运算、比较运算、逻辑运算、文本插值 `{var}`
- 内置函数：`random(min,max)`、`len(str)`、`upper(str)`、`lower(str)`、`abs(n)`、`floor(n)`、`ceil(n)`
- 持久化变量：`persistent.var` 跨周目保存，支持成就/CG 解锁追踪

#### 叙事系统
- 角色立绘：表情系统、位置控制、入场动画、角色变换（scale/alpha/x/y/rotate）
- 背景场景：8 种内置背景、场景过渡效果（dissolve/fade/slide/wipe/blinds/pixellate）
- NVL 旁白模式：累积式文本显示
- 富文本格式：加粗、斜体、颜色、字号、震动效果
- 打字机效果：可调速度，点击跳过

#### 游戏系统
- 物品栏：`@inventory add/remove` 物品管理
- 限时选项：`@timedchoice` 倒计时选择
- 文本输入：`@input` 玩家输入，支持持久化存储
- 粒子/天气特效：雨、雪、樱花、萤火虫
- 侧边头像、屏幕特效（震动/闪光/窗口显隐）、图片覆盖层

#### 音频系统
- 三通道音频：BGM、SFX、Voice
- 独立音量控制，Web Audio API 纯代码生成音色

#### UI 系统（Ren'Py 风格）
- 主菜单、对话框、快捷菜单、设置面板、存档/读档、历史回顾
- CG 图鉴、成就系统、额外内容、开发者控制台
- 国际化（i18n）：中英文切换

#### 商业化特性
- 游戏元数据 `@meta` 指令
- Canvas API 存档缩略图
- GPU 加速 CSS 转场动画（7 种）
- React.lazy + manualChunks 代码分割（~285KB）
- 一键导出独立 HTML（Vite 插件打包 IIFE）
- 性能优化：React.memo、useMemo/useCallback、虚拟列表、LRU 富文本缓存
- 响应式设计：移动端/平板自适应
- 错误边界：优雅错误处理

#### 编辑器
- CodeMirror 6 代码编辑器，自定义 DSL 语法高亮
- 34 个工具栏快捷插入按钮
- 实时预览（共享 @vn-lite/runtime Engine）
- 素材库面板
- 一键发布（URL hash 分享，零后端）
- 导出单 HTML

#### 测试
- 292 个 Vitest 单元测试（112 parser + 180 engine）
- 31 个 Playwright E2E 测试（10 editor + 10 player + 11 game-flow）

#### CI/CD
- GitHub Actions 双 job：test（单元测试 + 构建）+ e2e（Playwright + 报告上传）
- GitHub Pages 自动部署工作流

### 架构
- pnpm workspaces monorepo
- packages/shared（类型定义）、packages/script（解析器）、packages/runtime（引擎）
- apps/web（React 18 + TypeScript + Vite 前端）
- 引擎模块化：engine.ts + expr/（tokenizer/evaluator/interpolate）
- 自定义 Hooks：useGameEngine、useGameEffects、useAudioSync、useKeyboardShortcuts
- CSS 模块化：editor/player/panels/effects/responsive

### 开发阶段历程
- **P0** — 关键 Bug 修复：存档系统补全 6 字段、HTML 导出、解析器错误行号、回滚机制
- **P1** — 架构重构：engine.ts 拆分、4 个 Hook 提取、CSS 4 文件模块化
- **P2** — 商业化特性：包体积优化、Canvas 缩略图、@meta、GPU 转场、i18n
- **P3** — 文档与体验：LoadingScreen、错误边界、响应式设计
- **P4A-B** — 响应式设计 + 错误边界
- **P4C** — 性能优化：React.memo、useMemo/useCallback、虚拟列表、LRU 缓存
- **P4D** — E2E 测试框架：Playwright 31 个用例 + CI 集成
- **P4E** — 最终验收：README 文档更新、版本 v1.0.0
- **P5** — 作品集展示：GitHub Pages 部署、截图、CHANGELOG、CONTRIBUTING
