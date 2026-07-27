# vn-lite

轻量 Web 端视觉小说编辑器 + 发布平台。

打开浏览器就写，像写小说，一键生成可分享链接——只做 LetsGal 不碰的那个轻场景。

## 架构

```
vn-lite/
├─ apps/
│  └─ web/            # 播放器（Phase 1）/ 编辑器（Phase 2）
├─ packages/
│  ├─ shared/         # 脚本节点类型 + 场景状态（前后端共享）
│  ├─ script/         # 脚本解析器（文本 DSL → 节点图）
│  └─ runtime/        # 运行时引擎（状态机 + 分支 + 存档）
└─ pnpm-workspace.yaml
```

核心约束：编辑器预览与播放器共享同一个 `@vn-lite/runtime` 包——"所见即所得"由架构保证，而非靠对齐。

## 脚本格式

极简文本 DSL，会写 Markdown 的人五分钟上手：

```
@title 标题
@bg 背景
@bgm 音乐
@char 角色 表情 位置       # left | center | right
@clear [char|bg]           # 清场
@ending                    # 标记结局
#label                     # 跳转锚点
-> label                   # 无条件跳转
- 选项文本 -> label         # 选项（连续多行合并）
角色名: 台词                # 带说话人
纯文本行                    # 无说话人的台词
// 注释
```

## 开发

```bash
pnpm install
pnpm dev          # 启动编辑器 http://localhost:5173
pnpm test         # 运行单元测试（58 个用例）
pnpm test:watch   # 监听模式
pnpm build:web    # 构建生产版本
```

## 测试

核心逻辑（脚本解析器 + 运行时引擎）由 Vitest 单元测试覆盖，共 58 个用例：

- `packages/script/src/parser.test.ts` — 25 个：指令解析、台词识别、选项合并、标签映射、完整脚本
- `packages/runtime/src/engine.test.ts` — 33 个：状态推进、指令执行、跳转分支、结局判定、不可变性、存档读档、重玩、边界情况

CI 通过 GitHub Actions 自动运行测试 + 构建（`.github/workflows/ci.yml`）。

## 阶段

- **Phase 1 · 运行时 + 播放器** ✅：脚本解析、DOM 渲染、分支跳转、存档。验收：含两个结局的短篇能完整播放。
- **Phase 2 · 编辑器 + 发布** ✅：CodeMirror 写作区、工具栏快捷插入、内嵌实时预览、发布为可分享链接（脚本编码到 URL hash，零后端）。
- **Phase 3 · 打磨** ✅：内置素材库（8 背景 + 4 角色 SVG + 4 BGM）、打字机效果、阅读统计（时长 + 步数 + 结局计数）、导出单 HTML（离线可玩）、移动端适配。
- **Phase 4 · 工程化** ✅：Vitest 单元测试（58 用例覆盖解析器 + 引擎）、GitHub Actions CI（测试 + 构建自动化）。

> 渲染层说明：Phase 1 先用 DOM 跑通"解析→状态机→渲染"闭环，验证脚本格式与分支逻辑；PixiJS 渲染器在闭环稳定后接入，渲染层已做接口隔离。

> 编辑器预览与播放器共享同一个 `@vn-lite/runtime` 包——"所见即所得"由架构保证，而非靠对齐。
