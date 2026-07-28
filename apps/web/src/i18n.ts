/**
 * 国际化（i18n）系统
 *
 * 提供 UI 字符串的中英文翻译。
 * 通过 useI18n hook 获取翻译函数 t(key)。
 *
 * 扩展方式：
 *   1. 在 translations 中添加新的 key
 *   2. 为每种语言提供翻译
 *   3. 在组件中使用 t('key') 引用
 */

import { useCallback } from 'react';
import type { Language } from '@vn-lite/shared';

/** 翻译键类型 */
type TranslationKey =
  | 'menu.startGame'
  | 'menu.loadGame'
  | 'menu.extras'
  | 'menu.settings'
  | 'menu.subtitle'
  | 'menu.footer'
  | 'save.title'
  | 'save.loadTitle'
  | 'save.empty'
  | 'save.quick'
  | 'save.auto'
  | 'settings.title'
  | 'settings.textSpeed'
  | 'settings.autoSpeed'
  | 'settings.bgmVolume'
  | 'settings.sfxVolume'
  | 'settings.voiceVolume'
  | 'settings.fullscreen'
  | 'settings.skipRead'
  | 'settings.language'
  | 'settings.reset'
  | 'settings.close'
  | 'history.title'
  | 'cg.title'
  | 'achievements.title'
  | 'extras.title'
  | 'extras.endings'
  | 'extras.playCount'
  | 'extras.playTime'
  | 'extras.cgGallery'
  | 'extras.achievements'
  | 'extras.locked'
  | 'player.clickContinue'
  | 'player.autoMode'
  | 'player.skipMode'
  | 'player.clickSkip'
  | 'player.loading'
  | 'player.step'
  | 'player.endings'
  | 'ending.label'
  | 'ending.playtime'
  | 'ending.restart'
  | 'ending.menu'
  | 'ending.unlocked'
  | 'achievement.unlocked'
  | 'inventory.obtained'
  | 'inventory.lost'
  | 'input.placeholder'
  | 'input.default'
  | 'input.confirm'
  | 'dev.title'
  | 'dev.variables'
  | 'dev.persistent'
  | 'dev.state'
  | 'common.back'
  | 'common.delete'
  | 'common.close'
  | 'common.confirm';

/** 翻译字典 */
const translations: Record<Language, Record<TranslationKey, string>> = {
  'zh-CN': {
    'menu.startGame': '开始游戏',
    'menu.loadGame': '读取存档',
    'menu.extras': '额外内容',
    'menu.settings': '设置',
    'menu.subtitle': 'VN Lite · 视觉小说引擎',
    'menu.footer': 'VN Lite v1.0 · Powered by @vn-lite/runtime',
    'save.title': '存档',
    'save.loadTitle': '读档',
    'save.empty': '— 空槽位 —',
    'save.quick': '快速',
    'save.auto': '自动',
    'settings.title': '设置',
    'settings.textSpeed': '文字速度',
    'settings.autoSpeed': '自动播放间隔',
    'settings.bgmVolume': 'BGM 音量',
    'settings.sfxVolume': '音效音量',
    'settings.voiceVolume': '语音音量',
    'settings.fullscreen': '全屏模式',
    'settings.skipRead': '跳过已读文本',
    'settings.language': '界面语言',
    'settings.reset': '恢复默认',
    'settings.close': '关闭',
    'history.title': '对话历史',
    'cg.title': 'CG 图鉴',
    'achievements.title': '成就',
    'extras.title': '额外内容',
    'extras.endings': '已解锁结局',
    'extras.playCount': '游玩次数',
    'extras.playTime': '总游玩时间',
    'extras.cgGallery': 'CG 图鉴',
    'extras.achievements': '成就列表',
    'extras.locked': '??? (未解锁)',
    'player.clickContinue': '▼ 点击 / 空格继续',
    'player.autoMode': '▶ 自动播放中',
    'player.skipMode': '⏭ 跳过中',
    'player.clickSkip': '▼ 点击跳过',
    'player.loading': '加载中…',
    'player.step': '步',
    'player.endings': '结局',
    'ending.label': '— 完 —',
    'ending.playtime': '游玩时长',
    'ending.restart': '重新开始',
    'ending.menu': '返回菜单',
    'ending.unlocked': '已解锁',
    'achievement.unlocked': '成就解锁',
    'inventory.obtained': '获得物品',
    'inventory.lost': '失去物品',
    'input.placeholder': '在此输入…',
    'input.default': '默认值：',
    'input.confirm': '确认',
    'dev.title': '开发者控制台 (Shift+D 切换)',
    'dev.variables': '变量',
    'dev.persistent': '持久化变量',
    'dev.state': '状态',
    'common.back': '← 菜单',
    'common.delete': '✕',
    'common.close': '✕',
    'common.confirm': '确认',
  },
  en: {
    'menu.startGame': 'Start Game',
    'menu.loadGame': 'Load Game',
    'menu.extras': 'Extras',
    'menu.settings': 'Settings',
    'menu.subtitle': 'VN Lite · Visual Novel Engine',
    'menu.footer': 'VN Lite v1.0 · Powered by @vn-lite/runtime',
    'save.title': 'Save',
    'save.loadTitle': 'Load',
    'save.empty': '— Empty —',
    'save.quick': 'Quick',
    'save.auto': 'Auto',
    'settings.title': 'Settings',
    'settings.textSpeed': 'Text Speed',
    'settings.autoSpeed': 'Auto Play Speed',
    'settings.bgmVolume': 'BGM Volume',
    'settings.sfxVolume': 'SFX Volume',
    'settings.voiceVolume': 'Voice Volume',
    'settings.fullscreen': 'Fullscreen',
    'settings.skipRead': 'Skip Read Text',
    'settings.language': 'Language',
    'settings.reset': 'Reset to Default',
    'settings.close': 'Close',
    'history.title': 'Dialogue History',
    'cg.title': 'CG Gallery',
    'achievements.title': 'Achievements',
    'extras.title': 'Extras',
    'extras.endings': 'Endings Unlocked',
    'extras.playCount': 'Play Count',
    'extras.playTime': 'Total Play Time',
    'extras.cgGallery': 'CG Gallery',
    'extras.achievements': 'Achievements',
    'extras.locked': '??? (Locked)',
    'player.clickContinue': '▼ Click / Space to continue',
    'player.autoMode': '▶ Auto playing',
    'player.skipMode': '⏭ Skipping',
    'player.clickSkip': '▼ Click to skip',
    'player.loading': 'Loading…',
    'player.step': 'steps',
    'player.endings': 'Endings',
    'ending.label': '— The End —',
    'ending.playtime': 'Play time',
    'ending.restart': 'Restart',
    'ending.menu': 'Back to Menu',
    'ending.unlocked': 'Unlocked',
    'achievement.unlocked': 'Achievement Unlocked',
    'inventory.obtained': 'Item Obtained',
    'inventory.lost': 'Item Lost',
    'input.placeholder': 'Type here…',
    'input.default': 'Default:',
    'input.confirm': 'Confirm',
    'dev.title': 'Developer Console (Shift+D to toggle)',
    'dev.variables': 'Variables',
    'dev.persistent': 'Persistent Variables',
    'dev.state': 'State',
    'common.back': '← Menu',
    'common.delete': '✕',
    'common.close': '✕',
    'common.confirm': 'Confirm',
  },
};

/**
 * 翻译函数类型
 */
export type TranslateFn = (key: TranslationKey) => string;

/**
 * 获取翻译函数
 *
 * @param language 当前语言
 * @returns 翻译函数 t(key)
 */
export function useI18n(language: Language): { t: TranslateFn } {
  const t = useCallback(
    (key: TranslationKey) => {
      const dict = translations[language] ?? translations['zh-CN'];
      return dict[key] ?? key;
    },
    [language],
  );

  return { t };
}

/** 导出翻译键列表，用于编辑器自动补全等 */
export const TRANSLATION_KEYS = Object.keys(translations['zh-CN']) as TranslationKey[];
