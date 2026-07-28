import { test, expect } from '@playwright/test';

/**
 * 编辑器 E2E 测试
 *
 * 覆盖：编辑器加载、工具栏、代码编辑、预览、素材库、发布、导出。
 */
test.describe('编辑器', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('加载编辑器并显示示例脚本', async ({ page }) => {
    // 品牌标识
    await expect(page.locator('.editor-logo')).toContainText('VN');
    await expect(page.locator('.editor-subtitle')).toContainText('编辑器');

    // CodeMirror 编辑器可见且包含示例脚本内容
    const editor = page.locator('.cm-content');
    await expect(editor).toBeVisible();
    await expect(editor).toContainText('雨夜便利店');

    // 预览面板可见
    await expect(page.locator('.preview-pane')).toBeVisible();
  });

  test('工具栏按钮正确插入代码片段', async ({ page }) => {
    const editorContent = page.locator('.cm-content');

    // 点击 @bg 按钮（使用精确匹配避免 @bgm 等干扰）
    const bgBtn = page.locator('.tool-btn', { hasText: '@bg' }).filter({ hasText: /^@bg$/ }).first();
    await bgBtn.click();

    // 编辑器内容应包含 @bg
    await expect(editorContent).toContainText('@bg');

    // 点击 @char 按钮
    const charBtn = page.locator('.tool-btn', { hasText: '@char' }).first();
    await charBtn.click();
    await expect(editorContent).toContainText('@char girl smile center');
  });

  test('预览面板渲染对话内容', async ({ page }) => {
    // 等待预览加载
    const previewStage = page.locator('.preview-stage');
    await expect(previewStage).toBeVisible();

    // 预览应显示 NVL 旁白文本（示例脚本以 NVL 模式开场）
    const nvlText = page.locator('.preview-text, .preview-dialogue, .nvl-text');
    await expect(nvlText.first()).toBeVisible({ timeout: 10_000 });
  });

  test('预览面板支持点击推进', async ({ page }) => {
    const previewStage = page.locator('.preview-stage');
    await expect(previewStage).toBeVisible();

    // 点击预览区域推进剧情
    await previewStage.click();
    // 等待短暂时间让引擎响应
    await page.waitForTimeout(300);

    // 再次点击
    await previewStage.click();
    await page.waitForTimeout(300);
  });

  test('素材库面板可打开和关闭', async ({ page }) => {
    // 点击"素材库"按钮
    await page.locator('.header-link', { hasText: '素材库' }).click();

    // 素材面板可见
    const assetsPanel = page.locator('.assets-panel');
    await expect(assetsPanel).toBeVisible();

    // 验证素材分类
    await expect(page.locator('.assets-section-title', { hasText: '背景' })).toBeVisible();
    await expect(page.locator('.assets-section-title', { hasText: '角色' })).toBeVisible();
    await expect(page.locator('.assets-section-title', { hasText: '音乐' })).toBeVisible();

    // 关闭素材库
    await page.locator('.assets-close').click();
    await expect(assetsPanel).not.toBeVisible();
  });

  test('素材库点击素材插入对应代码', async ({ page }) => {
    await page.locator('.header-link', { hasText: '素材库' }).click();
    await expect(page.locator('.assets-panel')).toBeVisible();

    // 点击第一个背景素材
    const firstBg = page.locator('.assets-section .asset-card').first();
    await firstBg.click();

    // 编辑器应包含 @bg
    await expect(page.locator('.cm-content')).toContainText('@bg');
  });

  test('全屏预览在新窗口打开', async ({ page, context }) => {
    const pagePromise = context.waitForEvent('page');
    await page.locator('.header-link', { hasText: '全屏预览' }).click();
    const newPage = await pagePromise;
    await newPage.waitForLoadState('networkidle');

    // 新页面应包含播放器主菜单
    await expect(newPage.locator('.main-menu')).toBeVisible({ timeout: 15_000 });
    await newPage.close();
  });

  test('发布按钮生成分享链接', async ({ page }) => {
    // 监听剪贴板权限
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

    await page.locator('.publish-btn').click();

    // 发布弹窗可见
    const publishModal = page.locator('.publish-modal');
    await expect(publishModal).toBeVisible();
    await expect(page.locator('.publish-title')).toContainText('链接已生成');

    // URL 文本框包含链接
    const urlField = page.locator('.publish-url');
    await expect(urlField).toHaveValue(/.+/);

    // 关闭弹窗
    await page.locator('.publish-close').click();
    await expect(publishModal).not.toBeVisible();
  });

  test('语法错误时显示解析错误提示', async ({ page }) => {
    // 清空编辑器并输入有语法错误的脚本
    const editor = page.locator('.cm-content');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('@title Test\nif unfinished\n');

    // 等待解析
    await page.waitForTimeout(500);

    // 应显示解析错误
    const errorPanel = page.locator('.parse-errors');
    await expect(errorPanel).toBeVisible({ timeout: 5_000 });
  });

  test('移动端标签切换', async ({ page }) => {
    // 设置移动端视口
    await page.setViewportSize({ width: 375, height: 812 });

    // 移动端标签可见
    await expect(page.locator('.mobile-tab', { hasText: '编辑' })).toBeVisible();
    await expect(page.locator('.mobile-tab', { hasText: '预览' })).toBeVisible();

    // 切换到预览
    await page.locator('.mobile-tab', { hasText: '预览' }).click();
    await expect(page.locator('.preview-pane')).toHaveClass(/show/);

    // 切换回编辑
    await page.locator('.mobile-tab', { hasText: '编辑' }).click();
    await expect(page.locator('.editor-pane')).toHaveClass(/show/);
  });
});
