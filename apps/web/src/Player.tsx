import { useEffect, useState, useMemo, useCallback } from 'react';
import { SAMPLE_SCRIPT } from './sample';
import { getBackgroundCSS, getCharacterSVG } from './assets';
import { captureThumbnail } from './thumbnail';
import { useI18n } from './i18n';
import { useTypewriter } from './useTypewriter';
import { useAudio } from './useAudio';
import { useSettings } from './useSettings';
import { useSaveSlots } from './useSaveSlots';
import { usePersistent } from './usePersistent';
import { renderRichText } from './RichText';
import MainMenu from './MainMenu';
import SettingsPanel from './SettingsPanel';
import SaveLoadPanel from './SaveLoadPanel';
import HistoryPanel from './HistoryPanel';
import QuickMenu from './QuickMenu';
import CGGallery from './CGGallery';
import AchievementsPanel from './AchievementsPanel';
import ExtrasMenu from './ExtrasMenu';
import { useGameEngine } from './hooks/useGameEngine';
import { useGameEffects } from './hooks/useGameEffects';
import { useAudioSync } from './hooks/useAudioSync';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import DevConsole from './components/DevConsole';
import InputDialog from './components/InputDialog';
import {
  CharacterLayer,
  ImageOverlays,
  InventoryBar,
  TopBar,
  ChoicesList,
  NVLBox,
  TimedChoiceIndicator,
  PopupNotification,
  EndingScreen,
} from './components/StageParts';

type View = 'menu' | 'playing' | 'extras';
type Overlay = 'none' | 'settings' | 'save' | 'load' | 'history' | 'cg' | 'achievements';

export default function Player({ script }: { script?: string }) {
  const source = script ?? SAMPLE_SCRIPT;
  const [view, setView] = useState<View>('menu');
  const [overlay, setOverlay] = useState<Overlay>('none');

  // ===== Hooks =====
  const { settings, update: updateSetting, reset: resetSettings } = useSettings();
  const { t } = useI18n(settings.language);
  const { playBGM, playSFX, playVoice, stopAll, cleanup: cleanupAudio } = useAudio({
    bgmVolume: settings.bgmVolume,
    sfxVolume: settings.sfxVolume,
    voiceVolume: settings.voiceVolume,
  });
  const { slots, saveToSlot, loadFromSlot, deleteSlot, autoSave } = useSaveSlots();
  const {
    data: persistentData,
    updateVars, addEnding, unlockCG, unlockAchievement,
    incrementPlayCount, addPlayTime,
  } = usePersistent();

  // ===== 游戏引擎 =====
  const game = useGameEngine({
    source,
    persistentVars: persistentData.vars,
    onEnding: addEnding,
    onPlayTime: addPlayTime,
    onIncrementPlayCount: incrementPlayCount,
    autoSave,
  });

  const { scene, setScene, history, setHistory, stats, endingsReached } = game;

  // ===== 打字机 =====
  const { displayedText, isTyping, skip: skipTypewriter, reset: resetTypewriter } = useTypewriter(
    scene?.dialogue?.text ?? '',
    settings.textSpeed,
  );

  // ===== 游戏效果 =====
  const effects = useGameEffects({
    scene, view: view as string, onAdvance: game.onAdvance, isTyping,
    autoMode: game.autoMode, skipMode: game.skipMode, autoSpeed: settings.autoSpeed,
    resetTypewriter, skipTypewriter, engineRef: game.engineRef,
    unlockCG, unlockAchievement, updateVars, setScene, setHistory,
  });

  // ===== 音频同步 =====
  useAudioSync({ scene, view: view as string, playBGM, playSFX, playVoice });

  // ===== 键盘快捷键 =====
  useKeyboardShortcuts({
    view: view as string, overlay: overlay as string, scene, isTyping,
    onAdvance: game.onAdvance, skipTypewriter, onBack: game.onBack,
    setAutoMode: game.setAutoMode, setSkipMode: game.setSkipMode,
    setShowDevConsole: game.setShowDevConsole,
    saveToSlot, engineRef: game.engineRef,
  });

  // ===== 全屏切换 =====
  useEffect(() => {
    if (settings.fullscreen) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    }
  }, [settings.fullscreen]);

  // ===== 清理 =====
  useEffect(() => {
    return () => { cleanupAudio(); stopAll(); };
  }, [cleanupAudio, stopAll]);

  // ===== 存档/读档处理 =====
  const handleSave = useCallback((slot: number) => {
    const engine = game.engineRef.current;
    if (!engine || !scene) return;
    const thumb = captureThumbnail(scene);
    saveToSlot(slot, engine.save(), scene.title, scene.dialogue?.text || '', thumb);
    setOverlay('none');
  }, [scene, saveToSlot, game.engineRef]);

  const handleLoad = useCallback((slot: number) => {
    const data = loadFromSlot(slot);
    if (!data) return;
    game.handleLoad(data.data);
    setView('playing');
    setOverlay('none');
  }, [loadFromSlot, game]);

  const handleMenuReturn = useCallback(() => {
    game.handleMenuReturn(stopAll, updateVars);
    setView('menu');
    setOverlay('none');
  }, [game, stopAll, updateVars]);

  // ===== useMemo 优化：避免打字机 tick 时重复计算 =====
  const bgStyle = useMemo(() => scene ? getBackgroundCSS(scene.background) : '', [scene?.background]);
  const elapsed = useMemo(() => Math.floor((Date.now() - stats.startTime) / 1000), [stats.startTime, scene]);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const stageClassName = useMemo(() => `stage ${effects.effect === 'shake' ? 'screen-shake' : ''}`, [effects.effect]);
  const isNvl = useMemo(() => !!(scene?.nvlMode && scene?.nvlBlocks && scene.nvlBlocks.length > 0), [scene?.nvlMode, scene?.nvlBlocks]);
  const windowVisible = scene?.windowVisible !== false;

  // 稳定引用：避免传递新对象/数组给 memo 化子组件
  const EMPTY_INVENTORY = useMemo(() => ({}), []);
  const EMPTY_IMAGES = useMemo(() => [] as import('@vn-lite/shared').ScreenImage[], []);

  // ===== useCallback 优化：传递给 memo 子组件的回调 =====
  const onChoose = game.onChoose;
  const onRestart = game.onRestart;
  const onAdvance = game.onAdvance;

  // ===== 渲染：主菜单 =====
  if (view === 'menu') {
    return (
      <>
        <MainMenu
          title={game.parsedScript.current.title}
          metadata={game.parsedScript.current.metadata}
          hasSave={slots.some((s) => s !== null)}
          hasExtras={persistentData.endings.length > 0 || persistentData.unlockedCGs.length > 0 || persistentData.unlockedAchievements.length > 0}
          t={t}
          onStart={() => { game.initEngine(); setView('playing'); }}
          onLoad={() => setOverlay('load')}
          onExtras={() => setView('extras')}
          onSettings={() => setOverlay('settings')}
        />
        {overlay === 'settings' && (
          <SettingsPanel settings={settings} onUpdate={updateSetting} onReset={resetSettings} onClose={() => setOverlay('none')} t={t} />
        )}
        {overlay === 'load' && (
          <SaveLoadPanel mode="load" slots={slots} onSelect={handleLoad} onDelete={deleteSlot} onClose={() => setOverlay('none')} t={t} />
        )}
      </>
    );
  }

  // ===== 渲染：额外内容 =====
  if (view === 'extras') {
    return (
      <>
        <ExtrasMenu
          cgDefs={game.parsedScript.current.cgs}
          unlockedCGs={persistentData.unlockedCGs}
          achievements={game.parsedScript.current.achievements}
          unlockedAchievements={persistentData.unlockedAchievements}
          endings={persistentData.endings}
          playCount={persistentData.playCount}
          totalPlayTime={persistentData.totalPlayTime}
          onClose={() => setView('menu')}
          onOpenCG={() => setOverlay('cg')}
          onOpenAchievements={() => setOverlay('achievements')}
        />
        {overlay === 'cg' && <CGGallery cgDefs={game.parsedScript.current.cgs} unlockedCGs={persistentData.unlockedCGs} onClose={() => setOverlay('none')} />}
        {overlay === 'achievements' && <AchievementsPanel achievements={game.parsedScript.current.achievements} unlockedAchievements={persistentData.unlockedAchievements} onClose={() => setOverlay('none')} />}
      </>
    );
  }

  // ===== 渲染：播放中 =====
  if (!scene) return <div className="loading">{t('player.loading')}</div>;

  return (
    <>
      <div
        className={stageClassName}
        style={{ background: bgStyle }}
        onClick={() => {
          if (scene.ended || scene.choices?.length) return;
          if (isTyping) { skipTypewriter(); return; }
          onAdvance();
        }}
      >
        {/* 顶部栏 — memo 化，仅在 title/stats/endings 变化时重渲染 */}
        <TopBar
          title={scene.title}
          mins={mins}
          secs={secs}
          steps={stats.steps}
          endingsCount={endingsReached.length}
        />

        {/* 粒子/天气效果 */}
        {scene.particle && scene.particle !== 'none' && (
          <div className={`particle-layer particle-${scene.particle}`} />
        )}

        {/* 立绘 — memo 化，仅在 characters 数组变化时重渲染 */}
        <CharacterLayer characters={scene.characters} />

        {/* 图片覆盖层 — memo 化 */}
        <ImageOverlays images={scene.images ?? EMPTY_IMAGES} />

        {/* 侧边头像 */}
        {scene.sideImage && (
          <div className="side-image" dangerouslySetInnerHTML={{ __html: getCharacterSVG(scene.sideImage, 'default') }} />
        )}

        {/* 物品栏 — memo 化 */}
        <InventoryBar inventory={scene.inventory ?? EMPTY_INVENTORY} />

        {/* 物品通知 */}
        {effects.inventoryPopup && (
          <PopupNotification
            icon={effects.inventoryPopup.action === 'add' ? '🎒' : '📤'}
            label={effects.inventoryPopup.action === 'add' ? '获得物品' : '失去物品'}
            name={effects.inventoryPopup.id}
          />
        )}

        {/* 过渡效果 */}
        {scene.transition && (
          <div key={effects.transitionKey} className={`transition-overlay ${scene.transition.type}`} style={{ animationDuration: `${scene.transition.duration}s` }} />
        )}

        {/* 闪光特效 */}
        {effects.effect === 'flash' && <div className="screen-flash" />}

        {/* 成就弹窗 */}
        {effects.achievementPopup && (
          <PopupNotification
            icon="🏆"
            label="成就解锁"
            name={game.getAchievementName(effects.achievementPopup)}
          />
        )}

        {/* 结局 / 选项 / 对话 */}
        {scene.ended ? (
          <EndingScreen
            endingText={scene.endingText}
            endingsCount={endingsReached.length}
            mins={mins}
            secs={secs}
            steps={stats.steps}
            t={t}
            onRestart={onRestart}
            onMenu={handleMenuReturn}
          />
        ) : (
          <>
            {scene.choices && scene.choices.length > 0 ? (
              <>
                {scene.timedChoice && scene.timedChoice > 0 && (
                  <TimedChoiceIndicator seconds={scene.timedChoice} timedChoiceKey={effects.timedChoiceKey} />
                )}
                <ChoicesList choices={scene.choices} onChoose={onChoose} />
              </>
            ) : (
              windowVisible && (
                isNvl ? (
                  <NVLBox
                    nvlBlocks={scene.nvlBlocks!}
                    isTyping={isTyping}
                    autoMode={game.autoMode}
                    skipMode={game.skipMode}
                    t={t}
                  />
                ) : (
                  scene.dialogue && (
                    <div className="dialogue-box" onClick={(e) => e.stopPropagation()}>
                      {scene.dialogue.speaker && <div className="speaker">{scene.dialogue.speaker}</div>}
                      <div className="dialogue-text">{renderRichText(displayedText)}</div>
                      <div className="prompt">{isTyping ? t('player.clickSkip') : game.autoMode ? t('player.autoMode') : game.skipMode ? t('player.skipMode') : t('player.clickContinue')}</div>
                    </div>
                  )
                )
              )
            )}

            {!scene.ended && (
              <QuickMenu
                autoMode={game.autoMode}
                skipMode={game.skipMode}
                canBack={game.sceneHistory.length > 0}
                onSave={() => setOverlay('save')}
                onLoad={() => setOverlay('load')}
                onBack={game.onBack}
                onToggleAuto={() => game.setAutoMode((p) => !p)}
                onToggleSkip={() => game.setSkipMode((p) => !p)}
                onHistory={() => setOverlay('history')}
                onSettings={() => setOverlay('settings')}
                onMenu={handleMenuReturn}
              />
            )}
          </>
        )}
      </div>

      {/* 覆盖层面板 */}
      {overlay === 'settings' && <SettingsPanel settings={settings} onUpdate={updateSetting} onReset={resetSettings} onClose={() => setOverlay('none')} t={t} />}
      {overlay === 'save' && <SaveLoadPanel mode="save" slots={slots} onSelect={handleSave} onDelete={deleteSlot} onClose={() => setOverlay('none')} t={t} />}
      {overlay === 'load' && <SaveLoadPanel mode="load" slots={slots} onSelect={handleLoad} onDelete={deleteSlot} onClose={() => setOverlay('none')} t={t} />}
      {overlay === 'history' && <HistoryPanel history={history} onClose={() => setOverlay('none')} />}
      {overlay === 'cg' && <CGGallery cgDefs={game.parsedScript.current.cgs} unlockedCGs={persistentData.unlockedCGs} onClose={() => setOverlay('none')} />}
      {overlay === 'achievements' && <AchievementsPanel achievements={game.parsedScript.current.achievements} unlockedAchievements={persistentData.unlockedAchievements} onClose={() => setOverlay('none')} />}

      {/* 文本输入对话框 */}
      {scene?.inputRequest && (
        <InputDialog
          inputRequest={scene.inputRequest}
          inputValue={game.inputValue}
          onChange={game.setInputValue}
          onSubmit={game.onSubmitInput}
        />
      )}

      {/* 开发者控制台 */}
      {game.showDevConsole && game.engineRef.current && view === 'playing' && (
        <DevConsole
          engine={game.engineRef.current}
          steps={stats.steps}
          historyLength={history.length}
          onClose={() => game.setShowDevConsole(false)}
        />
      )}
    </>
  );
}
