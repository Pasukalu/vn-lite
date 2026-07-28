import { test, expect, type Page } from '@playwright/test';

/**
 * 播放器 E2E 测试
 *
 * 覆盖：主菜单、对话推进、选项选择、存档/读档、设置、历史记录、快捷菜单。
 * 通过全屏预览链接进入播放器。
 */

/** 导航到播放器页面（通过编辑器的"全屏预览"按钮在新页面打开） */
async function gotoPlayer(page: Page): Promise<Page> {
  await page.goto('/');
  const [playerPage] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('.header-link', { hasText: '全屏预览' }).click(),
  ]);
  await playerPage.waitForLoadState('networkidle');
  await playerPage.waitForSelector('.main-menu', { timeout: 15_000 });
  return playerPage;
}

/** 开始游戏并返回播放器页面 */
async function startGame(page: Page): Promise<Page> {
  const playerPage = await gotoPlayer(page);
  await playerPage.locator('.main-menu-btn', { hasText: '开始游戏' }).click();
  await expect(playerPage.locator('.stage')).toBeVisible({ timeout: 10_000 });
  return playerPage;
}

test.describe('播放器', () => {

  test('主菜单正确显示', async ({ page }) => {
    const playerPage = await gotoPlayer(page);

    await expect(playerPage.locator('.main-menu-title')).toContainText('雨夜便利店');
    await expect(playerPage.locator('.main-menu-description')).toContainText('便利店');
    await expect(playerPage.locator('.main-menu-btn', { hasText: '开始游戏' })).toBeVisible();
    await expect(playerPage.locator('.main-menu-btn', { hasText: '读取存档' })).toBeVisible();
    await expect(playerPage.locator('.main-menu-btn', { hasText: '设置' })).toBeVisible();

    await playerPage.close();
  });

  test('开始游戏后进入对话', async ({ page }) => {
    const playerPage = await startGame(page);

    // NVL 模式或对话框可见
    const nvlBox = playerPage.locator('.nvl-box');
    const dialogueBox = playerPage.locator('.dialogue-box');
    await expect(nvlBox.or(dialogueBox)).toBeVisible({ timeout: 10_000 });

    await playerPage.close();
  });

  test('对话推进与打字机效果', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');

    // 点击多次推进对话（跳过打字机 + 推进剧情）
    for (let i = 0; i < 10; i++) {
      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) break;
      const inputDialog = playerPage.locator('.input-dialog');
      if (await inputDialog.isVisible().catch(() => false)) break;
      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    await playerPage.close();
  });

  test('选项选择功能', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');

    // 推进到选项出现（跳过 NVL、输入等）
    for (let i = 0; i < 30; i++) {
      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) break;

      // 处理输入对话框
      const inputDialog = playerPage.locator('.input-dialog');
      if (await inputDialog.isVisible().catch(() => false)) {
        await playerPage.locator('.input-btn.primary').click();
        await playerPage.waitForTimeout(300);
        continue;
      }

      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    const choices = playerPage.locator('.choices .choice');
    const choiceCount = await choices.count();
    expect(choiceCount).toBeGreaterThan(0);

    await choices.first().click();
    await playerPage.waitForTimeout(500);
    await expect(playerPage.locator('.stage')).toBeVisible();

    await playerPage.close();
  });

  test('存档功能', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');

    // 推进几步（处理输入对话框）
    for (let i = 0; i < 10; i++) {
      // 如果输入对话框可见，先处理它
      const inputDialog = playerPage.locator('.input-dialog');
      if (await inputDialog.isVisible().catch(() => false)) {
        await playerPage.locator('.input-btn.primary').click();
        await playerPage.waitForTimeout(500);
        continue;
      }
      // 如果有选项，停止推进
      const choices = playerPage.locator('.choices .choice');
      if (await choices.count() > 0) break;
      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    // 确保输入对话框已关闭
    const inputOverlay = playerPage.locator('.input-overlay');
    await expect(inputOverlay).not.toBeVisible({ timeout: 3_000 });

    // 打开存档面板（先等待快捷菜单可见）
    await expect(playerPage.locator('.quick-menu')).toBeVisible({ timeout: 5_000 });
    await playerPage.locator('.qm-btn[title="存档"]').click();
    await expect(playerPage.locator('.save-load-panel')).toBeVisible();

    // 点击一个存档槽位（保存后面板自动关闭）
    const slot = playerPage.locator('.slot-card').nth(2);
    await slot.click();
    await playerPage.waitForTimeout(500);

    // 面板应已关闭
    await expect(playerPage.locator('.save-load-panel')).not.toBeVisible();

    await playerPage.close();
  });

  test('设置面板功能', async ({ page }) => {
    const playerPage = await gotoPlayer(page);

    await playerPage.locator('.main-menu-btn', { hasText: '设置' }).click();
    await expect(playerPage.locator('.settings-panel')).toBeVisible();
    await expect(playerPage.locator('.setting-section-title', { hasText: '语言' })).toBeVisible();

    const langSelect = playerPage.locator('.setting-select');
    await expect(langSelect).toBeVisible();

    await playerPage.locator('.panel-close').click();
    await expect(playerPage.locator('.settings-panel')).not.toBeVisible();

    await playerPage.close();
  });

  test('历史记录面板', async ({ page }) => {
    const playerPage = await startGame(page);
    const stage = playerPage.locator('.stage');

    // 推进几步产生历史记录
    for (let i = 0; i < 5; i++) {
      const inputDialog = playerPage.locator('.input-dialog');
      if (await inputDialog.isVisible().catch(() => false)) {
        await playerPage.locator('.input-btn.primary').click();
        await playerPage.waitForTimeout(300);
        continue;
      }
      await stage.click();
      await playerPage.waitForTimeout(300);
    }

    // 打开历史记录
    await playerPage.locator('.qm-btn[title="历史"]').click();
    await expect(playerPage.locator('.history-panel')).toBeVisible();

    const historyItems = playerPage.locator('.history-item');
    const count = await historyItems.count();
    expect(count).toBeGreaterThan(0);

    await playerPage.locator('.panel-close').click();

    await playerPage.close();
  });

  test('快捷菜单所有按钮可见', async ({ page }) => {
    const playerPage = await startGame(page);

    const quickMenu = playerPage.locator('.quick-menu');
    await expect(quickMenu).toBeVisible();

    await expect(playerPage.locator('.qm-btn[title="回退"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="存档"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="读档"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="自动播放"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="跳过"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="历史"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="设置"]')).toBeVisible();
    await expect(playerPage.locator('.qm-btn[title="主菜单"]')).toBeVisible();

    await playerPage.close();
  });

  test('自动播放模式切换', async ({ page }) => {
    const playerPage = await startGame(page);

    const autoBtn = playerPage.locator('.qm-btn[title="自动播放"]');
    await autoBtn.click();
    await expect(autoBtn).toHaveClass(/active/);

    await autoBtn.click();
    await expect(autoBtn).not.toHaveClass(/active/);

    await playerPage.close();
  });

  test('返回主菜单', async ({ page }) => {
    const playerPage = await startGame(page);

    playerPage.on('dialog', (dialog) => dialog.accept());
    await playerPage.locator('.qm-btn[title="主菜单"]').click();
    await playerPage.waitForTimeout(1000);

    // 应回到主菜单
    const mainMenu = playerPage.locator('.main-menu');
    await expect(mainMenu).toBeVisible({ timeout: 5_000 });

    await playerPage.close();
  });
});
