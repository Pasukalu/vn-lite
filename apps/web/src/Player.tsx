import { useEffect, useState } from 'react';
import type { SceneState } from '@vn-lite/shared';
import { SAMPLE_SCRIPT } from './sample';
import { getBackgroundCSS, getCharacterSVG, getCharacterColor, getImageOverlaySVG } from './assets';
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
  const handleSave = (slot: number) => {
    const engine = game.engineRef.current;
    if (!engine || !scene) return;
    const thumb = captureThumbnail(scene);
    saveToSlot(slot, engine.save(), scene.title, scene.dialogue?.text || '', thumb);
    setOverlay('none');
  };

  const handleLoad = (slot: number) => {
    const data = loadFromSlot(slot);
    if (!data) return;
    game.handleLoad(data.data);
    setView('playing');
    setOverlay('none');
  };

  const handleMenuReturn = () => {
    game.handleMenuReturn(stopAll, updateVars);
    setView('menu');
    setOverlay('none');
  };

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
          onStart={game.initEngine}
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

  const bgStyle = getBackgroundCSS(scene.background);
  const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const stageClassName = `stage ${effects.effect === 'shake' ? 'screen-shake' : ''}`;
  const isNvl = scene.nvlMode && scene.nvlBlocks && scene.nvlBlocks.length > 0;
  const windowVisible = scene.windowVisible !== false;

  return (
    <>
      <div
        className={stageClassName}
        style={{ background: bgStyle }}
        onClick={() => {
          if (scene.ended || scene.choices?.length) return;
          if (isTyping) { skipTypewriter(); return; }
          game.onAdvance();
        }}
      >
        {/* 顶部栏 */}
        <div className="topbar">
          <div className="topbar-left">
            <a className="back-edit" href="#/" onClick={(e) => e.preventDefault()}>← 菜单</a>
            <span className="title">{scene.title}</span>
          </div>
          <div className="actions">
            <span className="stat-info">{mins}:{secs.toString().padStart(2, '0')} · {stats.steps}步</span>
            {endingsReached.length > 0 && <span className="stat-info">结局 {endingsReached.length}</span>}
          </div>
        </div>

        {/* 粒子/天气效果 */}
        {scene.particle && scene.particle !== 'none' && (
          <div className={`particle-layer particle-${scene.particle}`} />
        )}

        {/* 立绘 */}
        <div className="characters">
          {scene.characters.map((c) => {
            const transform = c.transform;
            const transformStyle: React.CSSProperties = {};
            if (transform) {
              const parts: string[] = [];
              if (transform.x || transform.y) parts.push(`translate(${transform.x || 0}px, ${transform.y || 0}px)`);
              if (transform.scale) parts.push(`scale(${transform.scale})`);
              if (transform.rotate) parts.push(`rotate(${transform.rotate}deg)`);
              if (parts.length) transformStyle.transform = parts.join(' ');
              if (transform.alpha !== undefined) transformStyle.opacity = transform.alpha;
            }
            return (
              <div
                key={c.id}
                className={`char pos-${c.position} ${c.entering ? 'entering' : ''} char-with-transform`}
                style={{ borderColor: getCharacterColor(c.id), ...transformStyle }}
                dangerouslySetInnerHTML={{ __html: getCharacterSVG(c.id, c.expression) }}
              />
            );
          })}
        </div>

        {/* 图片覆盖层 */}
        {scene.images && scene.images.length > 0 && (
          <div className="image-overlays">
            {scene.images.map((img) => {
              const svg = getImageOverlaySVG(img.id);
              if (!svg) return null;
              return <div key={img.id} className={`img-overlay pos-${img.position}`} dangerouslySetInnerHTML={{ __html: svg }} />;
            })}
          </div>
        )}

        {/* 侧边头像 */}
        {scene.sideImage && (
          <div className="side-image" dangerouslySetInnerHTML={{ __html: getCharacterSVG(scene.sideImage, 'default') }} />
        )}

        {/* 物品栏 */}
        {scene.inventory && Object.keys(scene.inventory).length > 0 && (
          <div className="inventory-bar">
            {Object.entries(scene.inventory).map(([item, count]) => (
              <div key={item} className="inv-item">
                <span>{item}</span>
                {count > 1 && <span className="inv-count">×{count}</span>}
              </div>
            ))}
          </div>
        )}

        {/* 物品通知 */}
        {effects.inventoryPopup && (
          <div className="achievement-popup">
            <span className="ach-popup-icon">{effects.inventoryPopup.action === 'add' ? '🎒' : '📤'}</span>
            <div className="ach-popup-text">
              <div className="ach-popup-label">{effects.inventoryPopup.action === 'add' ? '获得物品' : '失去物品'}</div>
              <div className="ach-popup-name">{effects.inventoryPopup.id}</div>
            </div>
          </div>
        )}

        {/* 过渡效果 */}
        {scene.transition && (
          <div key={effects.transitionKey} className={`transition-overlay ${scene.transition.type}`} style={{ animationDuration: `${scene.transition.duration}s` }} />
        )}

        {/* 闪光特效 */}
        {effects.effect === 'flash' && <div className="screen-flash" />}

        {/* 成就弹窗 */}
        {effects.achievementPopup && (
          <div className="achievement-popup">
            <span className="ach-popup-icon">🏆</span>
            <div className="ach-popup-text">
              <div className="ach-popup-label">成就解锁</div>
              <div className="ach-popup-name">{game.getAchievementName(effects.achievementPopup)}</div>
            </div>
          </div>
        )}

        {/* 结局 / 选项 / 对话 */}
        {scene.ended ? (
          <div className="ending">
            <div className="ending-label">{t('ending.label')}</div>
            {scene.endingText && <div className="ending-text">{scene.endingText}</div>}
            {endingsReached.length > 1 && <div className="ending-stats">{t('ending.unlocked')} {endingsReached.length} {t('player.endings')}</div>}
            <div className="ending-playtime">{t('ending.playtime')} {mins}:{secs.toString().padStart(2, '0')} · {stats.steps} {t('player.step')}</div>
            <div className="ending-buttons">
              <button className="ending-btn" onClick={(e) => { e.stopPropagation(); game.onRestart(); }}>{t('ending.restart')}</button>
              <button className="ending-btn secondary" onClick={(e) => { e.stopPropagation(); handleMenuReturn(); }}>{t('ending.menu')}</button>
            </div>
          </div>
        ) : (
          <>
            {scene.choices && scene.choices.length > 0 ? (
              <>
                {scene.timedChoice && scene.timedChoice > 0 && (
                  <>
                    <div className="timed-choice-label">⏱ {scene.timedChoice}秒</div>
                    <div className="timed-choice-bar" key={effects.timedChoiceKey}>
                      <div className="timed-choice-fill" style={{ animationDuration: `${scene.timedChoice}s` }} />
                    </div>
                  </>
                )}
                <div className="choices">
                  {scene.choices.map((opt, i) => (
                    <button key={i} className="choice" onClick={(e) => { e.stopPropagation(); game.onChoose(i); }}>{opt.text}</button>
                  ))}
                </div>
              </>
            ) : (
              windowVisible && (
                isNvl ? (
                  <div className="nvl-box" onClick={(e) => e.stopPropagation()}>
                    {scene.nvlBlocks!.map((block, i) => (
                      <div key={i} className="nvl-line">
                        {block.speaker && <span className="nvl-speaker">{block.speaker}: </span>}
                        <span className="nvl-text">{renderRichText(block.text)}</span>
                      </div>
                    ))}
                    <div className="prompt">{isTyping ? t('player.clickSkip') : game.autoMode ? t('player.autoMode') : game.skipMode ? t('player.skipMode') : t('player.clickContinue')}</div>
                  </div>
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
