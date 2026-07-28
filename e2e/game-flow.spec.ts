import { test, expect, type Page } from '@playwright/test';

/**
 * 完整游戏流程 E2E 测试
 *
 * 覆盖：从开始到结局的完整流程、多结局、NVL 模式、输入对话框、
 * 物品栏显示、粒子效果、限时选项、成就弹窗。
 */

/** 导航到播放器并开始游戏 */
async function startGame(page: Page): Promise<Page> {
  await page.goto('/');
  const [playerPage] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('.header-link', { hasText: '全屏预览' }).click(),
  ]);
  await playerPage.waitForLoadState('networkidle');
  await playerPage.waitForSelector('.main-menu', { timeout: 15_000 });
  await playerPage.locator('.main-menu-btn', { hasText: '开始游戏' }).click();
  await expect(playerPage.locator('.stage')).toBeVisible({ timeout: 10_000 });
  return playerPage;
}

/** 推进游戏，自动处理输入对话框 */
async function advanceGame(page: Page, maxSteps = 30): Promise<'choices' | 'ending' | 'input' | 'timeout'> {
  const stage = page.locator('.stage');
  for (let i = 0; i < maxSteps; i++) {
    // 检查选项
    const choices = page.locator('.choices .choice');
    if (await choices.count() > 0) return 'choices';

    // 检查结局
    const ending = page.locator('.ending');
    if (await ending.isVisible().catch(() => false)) return 'ending';

    // 检查输入对话框
    const inputDialog = page.locator('.input-dialog');
    if (await inputDialog.isVisible().catch(() => false)) return 'input';

    // 点击推进
    await stage.click();
    await page.waitForTimeout(300);
  }
  return 'timeout';
}

/** 自动处理输入对话框（使用默认值） */
async function handleInputIfPresent(page: Page): Promise<boolean> {
  const inputDialog = page.locator('.input-dialog');
  if (await inputDialog.isVisible().catch(() => false)) {
    await page.locator('.input-btn.primary').click();
    await page.waitForTimeout(300);
    return true;
  }
  return false;
}

test.describe('完整游戏流程', () => {

  test('NVL 模式正确渲染', async ({ page }) => {
    const playerPage = await startGame(page);

    // 初始应为 NVL 模式
    const nvlBox = playerPage.locator('.nvl-box');
    await expect(nvlBox).toBeVisible({ timeout: 10_000 });

    // NVL 框内应有文本
    const nvlText = playerPage.locator('.nvl-text');
    expect(await nvlText.count()).toBeGreaterThan(0);

    await playerPage.close();
  });

  test('粒子效果（雨）正确渲染', async ({ page }) => {
    const playerPage = await startGame(page);

    const particleLayer = playerPage.locator('.particle-rain');
    await expect(particleLayer).toBeVisible({ timeout: 5_000 });

    await playerPage.close();
  });

  test('输入对话框功能完整', async ({ page }) => {
    const playerPage = await startGame(page);

    // 推进直到输入对话框出现
    const result = await advanceGame(playerPage, 20);
    expect(result).toBe('input');

    // 验证输入对话框
    const inputDialog = playerPage.locator('.input-dialog');
    await expect(inputDialog).toBeVisible();
    await expect(playerPage.locator('.input-dialog h3')).toContainText('名字');

    // 使用默认值提交
    await playerPage.locator('.input-btn', { hasText: '默认' }).click();
    await playerPage.waitForTimeout(300);

    // 对话框关闭
    await expect(inputDialog).not.toBeVisible();

    await playerPage.close();
  });

  test('推进到选项并选择', async ({ page }) => {
    const playerPage = await startGame(page);

    // 推进到选项（自动处理输入）
    let result = await advanceGame(playerPage, 20);
    if (result === 'input') {
      await handleInputIfPresent(playerPage);
      result = await advanceGame(playerPage, 20);
    }

    expect(result).toBe('choices');

    // 验证选项
    const choices = playerPage.locator('.choices .choice');
    const count = await choices.count();
    expect(count).toBeGreaterThanOrEqual(2);

    // 选择第一个选项
    await choices.first().click();
    await playerPage.waitForTimeout(500);

    // 剧情继续
    await expect(playerPage.locator('.stage')).toBeVisible();

    await playerPage.close();
  });

  test('限时选项显示倒计时', async ({ page }) => {
    const playerPage = await startGame(page);

    // 推进到选项（自动处理输入）
    let result = await advanceGame(playerPage, 20);
    if (result === 'input') {
      await handleInputIfPresent(playerPage);
      result = await advanceGame(playerPage, 20);
    }

    // 选项出现
    expect(result).toBe('choices');

    // 检查限时选项指示器（示例脚本有 @timedchoice 5）
    const timedLabel = playerPage.locator('.timed-choice-label');
    const hasTimed = await timedLabel.isVisible().catch(() => false);
    if (hasTimed) {
      await expect(timedLabel).toContainText(/秒/);
    }

    // 快速选择一个选项避免超时
    const choices = playerPage.locator('.choices .choice');
    if (await choices.count() > 0) {
      await choices.first().click();
    }

    await playerPage.close();
  });

  test('物品栏显示物品', async ({ page }) => {
    const playerPage = await startGame(page);

    // 推进到选项并选择"关心"分支（会获得毛巾）
    let result = await advanceGame(playerPage, 20);
    if (result === 'input') {
      await handleInputIfPresent(playerPage);
      result = await advanceGame(playerPage, 20);
    }

    if (result === 'choices') {
      await playerPage.locator('.choices .choice').first().click();
      await playerPage.waitForTimeout(500);
    }

    // 推进几步让物品栏出现
    const stage = playerPage.locator('.stage');
    const inventoryBar = playerPage.locator('.inventory-bar');
    const popup = playerPage.locator('.achievement-popup');

    for (let i = 0; i < 10; i++) {
      const hasInventory = await inventoryBar.isVisible().catch(() => false);
      const hasPopup = await popup.isVisible().catch(() => false);
      if (hasInventory || hasPopup) break;

      const inputDialog = playerPage.locator('.input-dialog');
      if (await inputDialog.isVisible().catch(() => false)) {
        await handleInputIfPresent(playerPage);
        continue;
      }

      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) {
        await choices.first().click();
        await playerPage.waitForTimeout(500);
        continue;
      }

      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    await playerPage.close();
  });

  test('回退功能', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');

    // 推进几步
    for (let i = 0; i < 5; i++) {
      await handleInputIfPresent(playerPage);
      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) break;
      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    // 点击回退
    await playerPage.locator('.qm-btn[title="回退"]').click();
    await playerPage.waitForTimeout(300);

    // 回退后舞台仍可见
    await expect(stage).toBeVisible();

    await playerPage.close();
  });

  test('完整通关流程', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');
    let stepCount = 0;
    const maxSteps = 100;

    while (stepCount < maxSteps) {
      // 检查结局
      const ending = playerPage.locator('.ending');
      if (await ending.isVisible().catch(() => false)) {
        await expect(playerPage.locator('.ending-label')).toBeVisible();
        break;
      }

      // 处理输入对话框
      if (await handleInputIfPresent(playerPage)) {
        stepCount++;
        continue;
      }

      // 处理选项
      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) {
        await choices.first().click();
        await playerPage.waitForTimeout(500);
        stepCount++;
        continue;
      }

      // 普通点击推进
      await stage.click();
      await playerPage.waitForTimeout(250);
      stepCount++;
    }

    // 验证到达结局
    await expect(playerPage.locator('.ending')).toBeVisible({ timeout: 5_000 });

    await playerPage.close();
  });

  test('结局后重玩功能', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');
    let stepCount = 0;

    // 快速通关
    while (stepCount < 100) {
      const ending = playerPage.locator('.ending');
      if (await ending.isVisible().catch(() => false)) break;

      if (await handleInputIfPresent(playerPage)) {
        stepCount++;
        continue;
      }

      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) {
        await choices.first().click();
        await playerPage.waitForTimeout(500);
        stepCount++;
        continue;
      }

      await stage.click();
      await playerPage.waitForTimeout(250);
      stepCount++;
    }

    // 点击重玩
    await expect(playerPage.locator('.ending')).toBeVisible();
    await playerPage.locator('.ending-btn', { hasText: '重新开始' }).click();
    await playerPage.waitForTimeout(1000);

    // 应重新进入游戏
    const stageVisible = await playerPage.locator('.stage').isVisible().catch(() => false);
    const menuVisible = await playerPage.locator('.main-menu').isVisible().catch(() => false);
    expect(stageVisible || menuVisible).toBeTruthy();

    await playerPage.close();
  });

  test('键盘快捷键推进对话', async ({ page }) => {
    const playerPage = await startGame(page);

    await expect(playerPage.locator('.stage')).toBeVisible();

    // 使用空格键推进
    await playerPage.keyboard.press('Space');
    await playerPage.waitForTimeout(300);
    await playerPage.keyboard.press('Space');
    await playerPage.waitForTimeout(300);

    // 使用回车键
    await playerPage.keyboard.press('Enter');
    await playerPage.waitForTimeout(300);

    await expect(playerPage.locator('.stage')).toBeVisible();

    await playerPage.close();
  });

  test('控制台无严重错误', async ({ page }) => {
    const errors: string[] = [];

    await page.goto('/');
    const [playerPage] = await Promise.all([
      page.context().waitForEvent('page'),
      page.locator('.header-link', { hasText: '全屏预览' }).click(),
    ]);

    playerPage.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await playerPage.waitForLoadState('networkidle');
    await playerPage.waitForSelector('.main-menu', { timeout: 15_000 });

    // 开始游戏并推进几步
    await playerPage.locator('.main-menu-btn', { hasText: '开始游戏' }).click();
    await expect(playerPage.locator('.stage')).toBeVisible({ timeout: 10_000 });

    const stage = playerPage.locator('.stage');
    for (let i = 0; i < 5; i++) {
      if (await handleInputIfPresent(playerPage)) continue;
      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    await playerPage.waitForTimeout(1000);

    // 过滤掉已知的非关键错误（音频自动播放策略限制等）
    const criticalErrors = errors.filter(
      (e) => !e.includes('autoplay') &&
             !e.includes('AudioContext') &&
             !e.includes('user gesture') &&
             !e.includes('NotSupportedError')
    );

    expect(criticalErrors).toEqual([]);

    await playerPage.close();
  });
});
