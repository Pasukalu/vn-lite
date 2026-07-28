# 贡献指南

感谢你对 VN-Lite 项目的兴趣！本文档指导如何参与开发。

## 环境准备

```bash
# 克隆仓库
git clone https://github.com/Pasukalu/vn-lite.git
cd vn-lite

# 安装依赖（需要 pnpm 9+）
pnpm install

# 启动开发服务器
pnpm dev
```

**前置要求**：Node.js 20+、pnpm 9+

## 项目结构

```
vn-lite/
├─ apps/web/           # React 前端（编辑器 + 播放器）
├─ packages/shared/    # 类型定义（前后端共享）
├─ packages/script/    # 脚本解析器（DSL → 节点图）
├─ packages/runtime/   # 运行时引擎（状态机 + 分支 + 存档）
├─ e2e/                # E2E 测试（Playwright）
└─ .github/workflows/  # CI/CD
```

**核心约束**：编辑器预览与播放器共享同一个 `@vn-lite/runtime` Engine 类——"所见即所得"由架构保证。

## 开发流程

### 1. 创建分支

```bash
git checkout -b feat/your-feature
# 或
git checkout -b fix/your-bugfix
```

### 2. 编码

- 遵循 TypeScript 严格模式
- 编辑器/播放器共享类型从 `@vn-lite/shared` 导入
- 新增指令需同时更新解析器（`packages/script/src/parser.ts`）和引擎（`packages/runtime/src/engine.ts`）
- CSS 按模块组织：`apps/web/src/styles/` 下的 5 个文件

### 3. 测试

```bash
# 单元测试
pnpm test

# 监听模式
pnpm test:watch

# E2E 测试
pnpm test:e2e

# 全部测试
pnpm test:all
```

**测试要求**：
- 新增解析器功能 → 在 `parser.test.ts` 添加测试
- 新增引擎功能 → 在 `engine.test.ts` 添加测试
- 新增 UI 功能 → 在 `e2e/` 添加 E2E 测试
- Engine 的 `advance()` 必须返回新对象引用以触发 React 重渲染

### 4. 构建

```bash
pnpm build:web    # 本地构建
pnpm build:pages  # GitHub Pages 构建（含 base 路径）
```

### 5. 提交

使用约定式提交：

```
feat: 添加新功能
fix: 修复 Bug
refactor: 重构代码
docs: 文档更新
test: 测试相关
style: 样式调整
```

### 6. Pull Request

- 确保 `pnpm test:all` 全部通过
- 确保 `pnpm build:web` 无 TypeScript 错误
- PR 描述说明变更内容和测试方式

## 脚本语言扩展

如需添加新的 DSL 指令：

1. **解析器**（`packages/script/src/parser.ts`）：添加指令解析逻辑
2. **类型定义**（`packages/shared/`）：更新节点类型
3. **引擎**（`packages/runtime/src/engine.ts`）：添加指令执行逻辑
4. **编辑器工具栏**（`apps/web/src/Editor.tsx`）：添加快捷插入按钮
5. **测试**：在 parser.test.ts 和 engine.test.ts 添加测试用例

## 性能注意事项

- 使用 `React.memo` 包装不依赖打字机状态的子组件
- 使用 `useMemo` 缓存昂贵计算（如背景样式）
- 使用 `useCallback` 稳定传递给 memo 子组件的回调
- 避免在渲染路径中创建新对象/数组

## CI/CD

- push 到 main 分支自动触发 CI（测试 + 构建 + E2E）
- push 到 main 分支自动部署到 GitHub Pages
- PR 自动运行测试

## License

MIT
