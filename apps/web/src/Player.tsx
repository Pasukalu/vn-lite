import { useEffect, useRef, useState } from 'react';
import { parse } from '@vn-lite/script';
import { Engine } from '@vn-lite/runtime';
import type { SceneState } from '@vn-lite/shared';
import { SAMPLE_SCRIPT } from './sample';
import { getBackgroundCSS, getCharacterSVG, getCharacterColor } from './assets';
import { useTypewriter } from './useTypewriter';

/**
 * 全屏播放器。可接受外部脚本（分享链接），否则用示例脚本。
 */
export default function Player({ script }: { script?: string }) {
  const engineRef = useRef<Engine | null>(null);
  const [scene, setScene] = useState<SceneState | null>(null);
  const [saved, setSaved] = useState(false);
  const [stats, setStats] = useState({ steps: 0, startTime: Date.now() });
  const [endingsReached, setEndingsReached] = useState<string[]>([]);
  const source = script ?? SAMPLE_SCRIPT;

  useEffect(() => {
    const parsed = parse(source);
    const engine = new Engine(parsed);
    engineRef.current = engine;
    setScene(engine.advance());
    setStats({ steps: 0, startTime: Date.now() });
    setEndingsReached([]);
  }, [source]);

  const onAdvance = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const s = engine.getState();
    if (s.ended) return;
    const next = engine.advance();
    setScene(next);
    setStats((p) => ({ ...p, steps: p.steps + 1 }));
    if (next.ended && next.endingText) {
      setEndingsReached((prev) => prev.includes(next.endingText!) ? prev : [...prev, next.endingText!]);
    }
  };

  const onChoose = (i: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = engine.choose(i);
    setScene(next);
    setStats((p) => ({ ...p, steps: p.steps + 1 }));
    if (next.ended && next.endingText) {
      setEndingsReached((prev) => prev.includes(next.endingText!) ? prev : [...prev, next.endingText!]);
    }
  };

  const onRestart = () => {
    const engine = engineRef.current;
    if (!engine) return;
    setSaved(false);
    setScene(engine.restart());
    setStats({ steps: 0, startTime: Date.now() });
  };

  const onSave = () => {
    const engine = engineRef.current;
    if (!engine) return;
    localStorage.setItem('vn-save', engine.save());
    setSaved(true);
  };

  const onLoad = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const data = localStorage.getItem('vn-save');
    if (!data) return;
    setScene(engine.load(data));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!scene || scene.ended) return;
      if (scene.choices && scene.choices.length > 0) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scene]);

  // 打字机效果
  const { displayedText, isTyping, skip, reset } = useTypewriter(
    scene?.dialogue?.text ?? '',
    40
  );

  useEffect(() => { reset(); }, [scene?.dialogue?.text, reset]);

  if (!scene) return <div className="loading">加载中…</div>;

  const bgStyle = getBackgroundCSS(scene.background);
  const elapsed = Math.floor((Date.now() - stats.startTime) / 1000);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;

  return (
    <div
      className="stage"
      style={{ background: bgStyle }}
      onClick={() => {
        if (scene.ended || scene.choices?.length) return;
        if (isTyping) { skip(); return; }
        onAdvance();
      }}
    >
      <div className="topbar">
        <div className="topbar-left">
          <a className="back-edit" href="#/">← 编辑器</a>
          <span className="title">{scene.title}</span>
        </div>
        <div className="actions">
          <span className="stat-info">{mins}:{secs.toString().padStart(2,'0')} · {stats.steps}步</span>
          <button onClick={(e) => { e.stopPropagation(); onSave(); }}>
            {saved ? '已存档' : '存档'}
          </button>
          <button onClick={(e) => { e.stopPropagation(); onLoad(); }}>读档</button>
          <button onClick={(e) => { e.stopPropagation(); onRestart(); }}>重玩</button>
        </div>
      </div>

      <div className="characters">
        {scene.characters.map((c) => (
          <div
            key={c.id}
            className={`char pos-${c.position}`}
            style={{ borderColor: getCharacterColor(c.id) }}
            dangerouslySetInnerHTML={{ __html: getCharacterSVG(c.id, c.expression) }}
          />
        ))}
      </div>

      {scene.ended ? (
        <div className="ending">
          <div className="ending-label">— 完 —</div>
          {scene.endingText && <div className="ending-text">{scene.endingText}</div>}
          {endingsReached.length > 1 && (
            <div className="ending-stats">已解锁 {endingsReached.length} 个结局</div>
          )}
          <div className="ending-playtime">游玩时长 {mins}分{secs}秒 · {stats.steps} 步</div>
          <button className="ending-btn" onClick={(e) => { e.stopPropagation(); onRestart(); }}>
            重新开始
          </button>
        </div>
      ) : (
        <>
          {scene.choices && scene.choices.length > 0 ? (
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
          ) : (
            scene.dialogue && (
              <div className="dialogue-box" onClick={(e) => e.stopPropagation()}>
                {scene.dialogue.speaker && (
                  <div className="speaker">{scene.dialogue.speaker}</div>
                )}
                <div className="dialogue-text">{displayedText}</div>
                <div className="prompt">{isTyping ? '▼ 点击跳过' : '▼ 点击 / 空格继续'}</div>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
