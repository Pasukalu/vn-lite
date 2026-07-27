import { useEffect, useRef, useState, useCallback } from 'react';
import { parse } from '@vn-lite/script';
import { Engine } from '@vn-lite/runtime';
import type { SceneState, HistoryEntry } from '@vn-lite/shared';
import { SAMPLE_SCRIPT } from './sample';
import { getBackgroundCSS, getCharacterSVG, getCharacterColor, getImageOverlaySVG } from './assets';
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

type View = 'menu' | 'playing' | 'extras';
type Overlay = 'none' | 'settings' | 'save' | 'load' | 'history' | 'cg' | 'achievements';

/**
 * 全屏播放器 —— Ren'Py 级完整功能：
 * 主菜单、多槽存档、历史回顾、自动播放、跳过模式、设置面板、
 * 音频系统（BGM/SFX/Voice）、场景过渡、屏幕特效、
 * NVL 旁白模式、图片覆盖层、富文本、CG 图鉴、成就系统、
 * 持久化变量、额外内容菜单、回退功能、
 * While 循环、文本输入、粒子天气、侧边头像、限时选项、
 * 物品栏、角色变换、开发者控制台。
 */
export default function Player({ script }: { script?: string }) {
  const source = script ?? SAMPLE_SCRIPT;
  const parsedScript = useRef(parse(source));

  // ===== 核心状态 =====
  const engineRef = useRef<Engine | null>(null);
  const [view, setView] = useState<View>('menu');
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [scene, setScene] = useState<SceneState | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [stats, setStats] = useState({ steps: 0, startTime: Date.now() });
  const [endingsReached, setEndingsReached] = useState<string[]>([]);
  const [autoMode, setAutoMode] = useState(false);
  const [skipMode, setSkipMode] = useState(false);
  const [effect, setEffect] = useState<'shake' | 'flash' | null>(null);
  const [transitionKey, setTransitionKey] = useState(0);
  const [achievementPopup, setAchievementPopup] = useState<string | null>(null);
  const [sceneHistory, setSceneHistory] = useState<{ index: number; state: SceneState; vars: Record<string, any> }[]>([]);

  // ===== 新功能状态 =====
  const [inputValue, setInputValue] = useState('');
  const [showDevConsole, setShowDevConsole] = useState(false);
  const [timedChoiceKey, setTimedChoiceKey] = useState(0);
  const [inventoryPopup, setInventoryPopup] = useState<{ id: string; action: string } | null>(null);

  // ===== Hooks =====
  const { settings, update: updateSetting, reset: resetSettings } = useSettings();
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

  // ===== 打字机 =====
  const { displayedText, isTyping, skip: skipTypewriter, reset: resetTypewriter } = useTypewriter(
    scene?.dialogue?.text ?? '',
    settings.textSpeed,
  );

  // ===== 初始化引擎 =====
  const initEngine = useCallback(() => {
    const parsed = parse(source);
    parsedScript.current = parsed;
    const engine = new Engine(parsed, persistentData.vars);
    engineRef.current = engine;
    setSceneHistory([]);
    const initial = engine.advance();
    setScene(initial);
    setHistory(engine.getHistory());
    setStats({ steps: 0, startTime: Date.now() });
    setEndingsReached([]);
    setAutoMode(false);
    setSkipMode(false);
    setView('playing');
    incrementPlayCount();
  }, [source, persistentData.vars, incrementPlayCount]);

  // ===== 推进逻辑 =====
  const onAdvance = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const s = engine.getState();
    if (s.ended) return;

    // 保存当前状态到历史（用于回退）
    setSceneHistory((prev) => [...prev.slice(-30), {
      index: engine['index'],
      state: { ...s },
      vars: engine.getVars(),
    }]);

    const next = engine.advance();
    setScene(next);
    setHistory(engine.getHistory());
    setStats((p) => ({ ...p, steps: p.steps + 1 }));

    if (next.ended && next.endingText) {
      setEndingsReached((prev) =>
        prev.includes(next.endingText!) ? prev : [...prev, next.endingText!],
      );
      addEnding(next.endingText);
      autoSave(engine.save(), next.title, next.endingText || '');
      // 累加游玩时间
      const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
      addPlayTime(elapsed);
    }
  }, [autoSave, addEnding, addPlayTime, stats.startTime]);

  const onChoose = useCallback((i: number) => {
    const engine = engineRef.current;
    if (!engine) return;

    setSceneHistory((prev) => [...prev.slice(-30), {
      index: engine['index'],
      state: { ...engine.getState() },
      vars: engine.getVars(),
    }]);

    const next = engine.choose(i);
    setScene(next);
    setHistory(engine.getHistory());
    setStats((p) => ({ ...p, steps: p.steps + 1 }));

    if (next.ended && next.endingText) {
      setEndingsReached((prev) =>
        prev.includes(next.endingText!) ? prev : [...prev, next.endingText!],
      );
      addEnding(next.endingText);
      autoSave(engine.save(), next.title, next.endingText || '');
    }
  }, [autoSave, addEnding]);

  // ===== 回退功能 =====
  const onBack = useCallback(() => {
    setSceneHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const engine = engineRef.current;
      if (!engine) return prev;

      // 恢复引擎状态
      engine.load(engine.save()); // 先保存当前
      // 直接用历史快照恢复
      // 由于引擎没有 public 的 index 设置方法，我们用 load 间接恢复
      // 这里通过重新 load 一个包含历史 index 的 save string 来恢复
      const restoreData = JSON.stringify({
        index: last.index,
        state: last.state,
        vars: last.vars,
        history: engine.getHistory().slice(0, -1),
      });
      engine.load(restoreData);
      setScene(engine.getState());
      setHistory(engine.getHistory());
      return prev.slice(0, -1);
    });
  }, []);

  const onRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    // 恢复持久化变量
    engine.setPersistentVars(persistentData.vars);
    const s = engine.restart();
    setScene(s);
    setHistory(engine.getHistory());
    setStats({ steps: 0, startTime: Date.now() });
    setAutoMode(false);
    setSkipMode(false);
    setSceneHistory([]);
    setShowDevConsole(false);
  }, [persistentData.vars]);

  // ===== 文本输入提交 =====
  const onSubmitInput = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const value = inputValue.trim() || scene?.inputRequest?.defaultValue || '';
    const next = engine.submitInput(value);
    setScene(next);
    setHistory(engine.getHistory());
    setInputValue('');
  }, [inputValue, scene?.inputRequest]);

  // ===== 限时选项超时 =====
  useEffect(() => {
    if (!scene?.timedChoice || scene?.ended) return;
    setTimedChoiceKey((k) => k + 1);
    const timer = setTimeout(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const next = engine.timedChoiceTimeout();
      setScene(next);
      setHistory(engine.getHistory());
    }, scene.timedChoice * 1000);
    return () => clearTimeout(timer);
  }, [scene?.timedChoice, scene?.ended]);

  // ===== 物品栏变更通知 =====
  useEffect(() => {
    if (scene?.inventoryChanged) {
      const ch = scene.inventoryChanged;
      setInventoryPopup({ id: ch.id, action: ch.action });
      const timer = setTimeout(() => setInventoryPopup(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [scene?.inventoryChanged]);

  // ===== 音频响应 =====
  const lastBgmRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view !== 'playing') return;
    const bgm = scene?.bgm;
    if (bgm !== lastBgmRef.current) {
      playBGM(bgm);
      lastBgmRef.current = bgm;
    }
  }, [scene?.bgm, view, playBGM]);

  const lastSfxRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view !== 'playing' || !scene?.sfx) return;
    if (scene.sfx !== lastSfxRef.current) {
      playSFX(scene.sfx);
      lastSfxRef.current = scene.sfx;
    }
  }, [scene?.sfx, view, playSFX]);

  const lastVoiceRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (view !== 'playing' || !scene?.voice) return;
    if (scene.voice !== lastVoiceRef.current) {
      playVoice(scene.voice);
      lastVoiceRef.current = scene.voice;
    }
  }, [scene?.voice, view, playVoice]);

  // ===== 屏幕特效 =====
  useEffect(() => {
    if (!scene?.effect) return;
    setEffect(scene.effect);
    const timer = setTimeout(() => setEffect(null), 400);
    return () => clearTimeout(timer);
  }, [scene?.effect, scene]);

  // ===== 过渡效果 =====
  useEffect(() => {
    if (scene?.transition) {
      setTransitionKey((k) => k + 1);
    }
  }, [scene?.transition]);

  // ===== 暂停自动推进 =====
  useEffect(() => {
    if (view !== 'playing' || !scene?.pause) return;
    const timer = setTimeout(() => {
      onAdvance();
    }, scene.pause * 1000);
    return () => clearTimeout(timer);
  }, [scene?.pause, view, onAdvance]);

  // ===== 自动播放 =====
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!autoMode || view !== 'playing') return;
    if (!scene || scene.ended || scene.choices?.length) return;
    if (isTyping) return;

    autoTimerRef.current = setTimeout(() => {
      onAdvance();
    }, settings.autoSpeed);

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    };
  }, [autoMode, view, scene, isTyping, settings.autoSpeed, onAdvance]);

  // ===== 跳过模式 =====
  const skipTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!skipMode || view !== 'playing') return;
    if (!scene || scene.ended || scene.choices?.length) return;

    skipTimerRef.current = setInterval(() => {
      skipTypewriter();
      onAdvance();
    }, 100);

    return () => {
      if (skipTimerRef.current) clearInterval(skipTimerRef.current);
    };
  }, [skipMode, view, scene, onAdvance, skipTypewriter]);

  // ===== 重置打字机 =====
  useEffect(() => {
    resetTypewriter();
  }, [scene?.dialogue?.text, resetTypewriter]);

  // ===== CG 解锁追踪 =====
  useEffect(() => {
    if (scene?.cgId) {
      unlockCG(scene.cgId);
    }
  }, [scene?.cgId, unlockCG]);

  // ===== 成就触发通知 =====
  useEffect(() => {
    if (scene?.achievementTriggered && scene.achievementTriggered.length > 0) {
      const achId = scene.achievementTriggered[0];
      unlockAchievement(achId);
      setAchievementPopup(achId);
      const timer = setTimeout(() => setAchievementPopup(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [scene?.achievementTriggered, unlockAchievement]);

  // ===== 持久化变量同步 =====
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || view !== 'playing') return;
    // 定期同步持久化变量到 localStorage
    const interval = setInterval(() => {
      const persistVars = engine.getPersistent();
      if (Object.keys(persistVars).length > 0) {
        updateVars(persistVars);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [view, updateVars]);

  // ===== 键盘快捷键 =====
  useEffect(() => {
    if (view !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (overlay !== 'none') return;
      if (!scene || scene.ended) return;

      if (e.code === 'Space' || e.code === 'Enter') {
        if (scene.choices?.length) return;
        e.preventDefault();
        if (isTyping) { skipTypewriter(); return; }
        onAdvance();
      } else if (e.code === 'KeyA') {
        setAutoMode((p) => !p);
      } else if (e.code === 'KeyS' && !e.ctrlKey) {
        setSkipMode((p) => !p);
      } else if (e.ctrlKey && e.code === 'KeyS') {
        e.preventDefault();
        const engine = engineRef.current;
        if (engine && scene) {
          saveToSlot(0, engine.save(), scene.title, scene.dialogue?.text || '');
        }
      } else if (e.code === 'ArrowUp' || e.code === 'Backspace') {
        e.preventDefault();
        onBack();
      } else if (e.code === 'KeyD' && e.shiftKey) {
        e.preventDefault();
        setShowDevConsole((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, overlay, scene, isTyping, onAdvance, skipTypewriter, saveToSlot, onBack]);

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
    return () => {
      cleanupAudio();
      stopAll();
    };
  }, [cleanupAudio, stopAll]);

  // ===== 存档/读档处理 =====
  const handleSave = useCallback((slot: number) => {
    const engine = engineRef.current;
    if (!engine || !scene) return;
    saveToSlot(slot, engine.save(), scene.title, scene.dialogue?.text || '');
    setOverlay('none');
  }, [scene, saveToSlot]);

  const handleLoad = useCallback((slot: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const data = loadFromSlot(slot);
    if (!data) return;
    engine.load(data.data);
    setScene(engine.getState());
    setHistory(engine.getHistory());
    setView('playing');
    setOverlay('none');
    setAutoMode(false);
    setSkipMode(false);
    setSceneHistory([]);
  }, [loadFromSlot]);

  const handleMenuReturn = useCallback(() => {
    stopAll();
    // 累加游玩时间
    const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
    if (elapsed > 0) addPlayTime(elapsed);
    // 同步持久化变量
    const engine = engineRef.current;
    if (engine) {
      const persistVars = engine.getPersistent();
      if (Object.keys(persistVars).length > 0) {
        updateVars(persistVars);
      }
    }
    setView('menu');
    setOverlay('none');
    setAutoMode(false);
    setSkipMode(false);
  }, [stopAll, stats.startTime, addPlayTime, updateVars]);

  // ===== 成就名称查找 =====
  const getAchievementName = useCallback((id: string): string => {
    const def = parsedScript.current.achievements[id];
    return def?.name ?? id;
  }, []);

  // ===== 渲染：主菜单 =====
  if (view === 'menu') {
    return (
      <>
        <MainMenu
          title={parsedScript.current.title}
          hasSave={slots.some((s) => s !== null)}
          hasExtras={persistentData.endings.length > 0 || persistentData.unlockedCGs.length > 0 || persistentData.unlockedAchievements.length > 0}
          onStart={initEngine}
          onLoad={() => setOverlay('load')}
          onExtras={() => setView('extras')}
          onSettings={() => setOverlay('settings')}
        />
        {overlay === 'settings' && (
          <SettingsPanel
            settings={settings}
            onUpdate={updateSetting}
            onReset={resetSettings}
            onClose={() => setOverlay('none')}
          />
        )}
        {overlay === 'load' && (
          <SaveLoadPanel
            mode="load"
            slots={slots}
            onSelect={handleLoad}
            onDelete={deleteSlot}
            onClose={() => setOverlay('none')}
          />
        )}
      </>
    );
  }

  // ===== 渲染：额外内容 =====
  if (view === 'extras') {
    return (
      <>
        <ExtrasMenu
          cgDefs={parsedScript.current.cgs}
          unlockedCGs={persistentData.unlockedCGs}
          achievements={parsedScript.current.achievements}
          unlockedAchievements={persistentData.unlockedAchievements}
          endings={persistentData.endings}
          playCount={persistentData.playCount}
          totalPlayTime={persistentData.totalPlayTime}
          onClose={() => setView('menu')}
          onOpenCG={() => setOverlay('cg')}
          onOpenAchievements={() => setOverlay('achievements')}
        />
        {overlay === 'cg' && (
          <CGGallery
            cgDefs={parsedScript.current.cgs}
            unlockedCGs={persistentData.unlockedCGs}
            onClose={() => setOverlay('none')}
          />
        )}
        {overlay === 'achievements' && (
          <AchievementsPanel
            achievements={parsedScript.current.achievements}
            unlockedAchievements={persistentData.unlockedAchievements}
            onClose={() => setOverlay('none')}
          />
        )}
      </>
    );
  }

  // ===== 渲染：播放中 =====
  if (!scene) return <div className="loading">加载中…</div>;

  const bgStyle = getBackgroundCSS(scene.background);
  const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const stageClassName = `stage ${effect === 'shake' ? 'screen-shake' : ''}`;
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
          onAdvance();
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
            {endingsReached.length > 0 && (
              <span className="stat-info">结局 {endingsReached.length}</span>
            )}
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
              return (
                <div
                  key={img.id}
                  className={`img-overlay pos-${img.position}`}
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              );
            })}
          </div>
        )}

        {/* 侧边头像 */}
        {scene.sideImage && (
          <div
            className="side-image"
            dangerouslySetInnerHTML={{ __html: getCharacterSVG(scene.sideImage, 'default') }}
          />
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

        {/* 物品获得/失去通知 */}
        {inventoryPopup && (
          <div className="achievement-popup">
            <span className="ach-popup-icon">{inventoryPopup.action === 'add' ? '🎒' : '📤'}</span>
            <div className="ach-popup-text">
              <div className="ach-popup-label">{inventoryPopup.action === 'add' ? '获得物品' : '失去物品'}</div>
              <div className="ach-popup-name">{inventoryPopup.id}</div>
            </div>
          </div>
        )}

        {/* 过渡效果 */}
        {scene.transition && (
          <div
            key={transitionKey}
            className={`transition-overlay ${scene.transition.type}`}
            style={{ animationDuration: `${scene.transition.duration}s` }}
          />
        )}

        {/* 闪光特效 */}
        {effect === 'flash' && <div className="screen-flash" />}

        {/* 成就弹窗 */}
        {achievementPopup && (
          <div className="achievement-popup">
            <span className="ach-popup-icon">🏆</span>
            <div className="ach-popup-text">
              <div className="ach-popup-label">成就解锁</div>
              <div className="ach-popup-name">{getAchievementName(achievementPopup)}</div>
            </div>
          </div>
        )}

        {/* 结局 / 选项 / 对话 */}
        {scene.ended ? (
          <div className="ending">
            <div className="ending-label">— 完 —</div>
            {scene.endingText && <div className="ending-text">{scene.endingText}</div>}
            {endingsReached.length > 1 && (
              <div className="ending-stats">已解锁 {endingsReached.length} 个结局</div>
            )}
            <div className="ending-playtime">游玩时长 {mins}分{secs}秒 · {stats.steps} 步</div>
            <div className="ending-buttons">
              <button className="ending-btn" onClick={(e) => { e.stopPropagation(); onRestart(); }}>
                重新开始
              </button>
              <button className="ending-btn secondary" onClick={(e) => { e.stopPropagation(); handleMenuReturn(); }}>
                返回菜单
              </button>
            </div>
          </div>
        ) : (
          <>
            {scene.choices && scene.choices.length > 0 ? (
              <>
                {/* 限时选项倒计时 */}
                {scene.timedChoice && scene.timedChoice > 0 && (
                  <>
                    <div className="timed-choice-label">⏱ {scene.timedChoice}秒</div>
                    <div className="timed-choice-bar" key={timedChoiceKey}>
                      <div
                        className="timed-choice-fill"
                        style={{ animationDuration: `${scene.timedChoice}s` }}
                      />
                    </div>
                  </>
                )}
                <div className="choices">
                  {scene.choices.map((opt, i) => (
                    <button
                      key={i}
                      className="choice"
                      onClick={(e) => { e.stopPropagation(); onChoose(i); }}
                    >
                      {opt.text}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              windowVisible && (
                isNvl ? (
                  /* NVL 模式：累积文本显示 */
                  <div className="nvl-box" onClick={(e) => e.stopPropagation()}>
                    {scene.nvlBlocks!.map((block, i) => (
                      <div key={i} className="nvl-line">
                        {block.speaker && <span className="nvl-speaker">{block.speaker}: </span>}
                        <span className="nvl-text">{renderRichText(block.text)}</span>
                      </div>
                    ))}
                    <div className="prompt">
                      {isTyping ? '▼ 点击跳过' : autoMode ? '▶ 自动播放中' : skipMode ? '⏭ 跳过中' : '▼ 点击 / 空格继续'}
                    </div>
                  </div>
                ) : (
                  scene.dialogue && (
                    <div className="dialogue-box" onClick={(e) => e.stopPropagation()}>
                      {scene.dialogue.speaker && (
                        <div className="speaker">{scene.dialogue.speaker}</div>
                      )}
                      <div className="dialogue-text">{renderRichText(displayedText)}</div>
                      <div className="prompt">
                        {isTyping ? '▼ 点击跳过' : autoMode ? '▶ 自动播放中' : skipMode ? '⏭ 跳过中' : '▼ 点击 / 空格继续'}
                      </div>
                    </div>
                  )
                )
              )
            )}

            {/* 快捷菜单 */}
            {!scene.ended && (
              <QuickMenu
                autoMode={autoMode}
                skipMode={skipMode}
                canBack={sceneHistory.length > 0}
                onSave={() => setOverlay('save')}
                onLoad={() => setOverlay('load')}
                onBack={onBack}
                onToggleAuto={() => setAutoMode((p) => !p)}
                onToggleSkip={() => setSkipMode((p) => !p)}
                onHistory={() => setOverlay('history')}
                onSettings={() => setOverlay('settings')}
                onMenu={handleMenuReturn}
              />
            )}
          </>
        )}
      </div>

      {/* 覆盖层面板 */}
      {overlay === 'settings' && (
        <SettingsPanel
          settings={settings}
          onUpdate={updateSetting}
          onReset={resetSettings}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'save' && (
        <SaveLoadPanel
          mode="save"
          slots={slots}
          onSelect={handleSave}
          onDelete={deleteSlot}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'load' && (
        <SaveLoadPanel
          mode="load"
          slots={slots}
          onSelect={handleLoad}
          onDelete={deleteSlot}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'history' && (
        <HistoryPanel
          history={history}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'cg' && (
        <CGGallery
          cgDefs={parsedScript.current.cgs}
          unlockedCGs={persistentData.unlockedCGs}
          onClose={() => setOverlay('none')}
        />
      )}
      {overlay === 'achievements' && (
        <AchievementsPanel
          achievements={parsedScript.current.achievements}
          unlockedAchievements={persistentData.unlockedAchievements}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* 文本输入对话框 */}
      {scene?.inputRequest && (
        <div className="input-overlay">
          <div className="input-dialog">
            <h3>{scene.inputRequest.prompt}</h3>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onSubmitInput(); }}
              placeholder={scene.inputRequest.defaultValue || '在此输入...'}
              autoFocus
            />
            {scene.inputRequest.defaultValue && (
              <div className="input-hint">默认值：{scene.inputRequest.defaultValue}</div>
            )}
            <div className="input-buttons">
              <button
                className="input-btn secondary"
                onClick={() => { setInputValue(scene.inputRequest?.defaultValue || ''); onSubmitInput(); }}
              >
                使用默认
              </button>
              <button
                className="input-btn primary"
                onClick={onSubmitInput}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 开发者控制台 */}
      {showDevConsole && engineRef.current && view === 'playing' && (
        <div className="dev-console">
          <div className="dev-console-header">
            <span>开发者控制台 (Shift+D 切换)</span>
            <button className="dev-console-close" onClick={() => setShowDevConsole(false)}>✕</button>
          </div>
          <div className="dev-console-body">
            <div className="dev-section-label">变量</div>
            {Object.entries(engineRef.current.getVars()).filter(([k]) => !k.startsWith('__inv_')).map(([k, v]) => (
              <div key={k} className="dev-var-row">
                <span className="dev-var-name">{k}</span>
                <span className="dev-var-value">{JSON.stringify(v)}</span>
              </div>
            ))}
            <div className="dev-section-label">持久化变量</div>
            {Object.entries(engineRef.current.getPersistent()).map(([k, v]) => (
              <div key={k} className="dev-var-row">
                <span className="dev-var-name">persistent.{k}</span>
                <span className="dev-var-value">{JSON.stringify(v)}</span>
              </div>
            ))}
            {Object.keys(engineRef.current.getInventory()).length > 0 && (
              <>
                <div className="dev-section-label">物品栏</div>
                {Object.entries(engineRef.current.getInventory()).map(([k, v]) => (
                  <div key={k} className="dev-var-row">
                    <span className="dev-var-name">{k}</span>
                    <span className="dev-var-value">×{v}</span>
                  </div>
                ))}
              </>
            )}
            <div className="dev-section-label">状态</div>
            <div className="dev-var-row">
              <span className="dev-var-name">steps</span>
              <span className="dev-var-value">{stats.steps}</span>
            </div>
            <div className="dev-var-row">
              <span className="dev-var-name">history</span>
              <span className="dev-var-value">{history.length} 条</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
