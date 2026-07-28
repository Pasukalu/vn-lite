import { useEffect, useRef, useState, useCallback, memo } from 'react';
import { parse } from '@vn-lite/script';
import { Engine } from '@vn-lite/runtime';
import type { SceneState } from '@vn-lite/shared';
import { getBackgroundCSS, getCharacterSVG, getCharacterColor } from './assets';
import { useTypewriter } from './useTypewriter';

/**
 * 编辑器内嵌预览：复用 @vn-lite/runtime 引擎。
 * 脚本变化时自动重解析、重置引擎，实现"所见即所得"。
 */
function PreviewImpl({ script }: { script: string }) {
  const engineRef = useRef<Engine | null>(null);
  const [scene, setScene] = useState<SceneState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const parsed = parse(script);
      const engine = new Engine(parsed);
      engineRef.current = engine;
      setError(null);
      setScene(engine.advance());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setScene(null);
    }
  }, [script]);

  const onAdvance = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const s = engine.getState();
    if (s.ended) return;
    setScene(engine.advance());
  }, []);

  const onChoose = useCallback((i: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    setScene(engine.choose(i));
  }, []);

  const onRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setScene(engine.restart());
  }, []);

  const { displayedText, isTyping, skip, reset } = useTypewriter(
    scene?.dialogue?.text ?? '',
    30
  );
  useEffect(() => { reset(); }, [scene?.dialogue?.text, reset]);

  if (error) {
    return (
      <div className="preview-error">
        <div className="preview-error-icon">!</div>
        <div className="preview-error-msg">{error}</div>
      </div>
    );
  }

  if (!scene) return <div className="preview-loading">编译中…</div>;

  const bgStyle = getBackgroundCSS(scene.background);

  return (
    <div
      className="preview-stage"
      style={{ background: bgStyle }}
      onClick={() => {
        if (scene.ended || scene.choices?.length) return;
        if (isTyping) { skip(); return; }
        onAdvance();
      }}
    >
      {/* 立绘 */}
      <div className="preview-chars">
        {scene.characters.map((c) => (
          <div
            key={c.id}
            className={`preview-char pos-${c.position}`}
            dangerouslySetInnerHTML={{ __html: getCharacterSVG(c.id, c.expression) }}
          />
        ))}
      </div>

      {/* 结局 */}
      {scene.ended ? (
        <div className="preview-ending">
          <div className="preview-ending-label">— 完 —</div>
          {scene.endingText && <div className="preview-ending-text">{scene.endingText}</div>}
          <button className="preview-ending-btn" onClick={(e) => { e.stopPropagation(); onRestart(); }}>
            重玩
          </button>
        </div>
      ) : scene.choices && scene.choices.length > 0 ? (
        <div className="preview-choices">
          {scene.choices.map((opt, i) => (
            <button
              key={i}
              className="preview-choice"
              onClick={(e) => { e.stopPropagation(); onChoose(i); }}
            >
              {opt.text}
            </button>
          ))}
        </div>
      ) : (
        scene.dialogue && (
          <div className="preview-dialogue" onClick={(e) => e.stopPropagation()}>
            {scene.dialogue.speaker && <div className="preview-speaker">{scene.dialogue.speaker}</div>}
            <div className="preview-text">{displayedText}</div>
          </div>
        )
      )}

      {/* 调试信息 */}
      <div className="preview-debug">
        {scene.background && <span>bg:{scene.background}</span>}
        {scene.bgm && <span>♪{scene.bgm}</span>}
      </div>
    </div>
  );
}

export default memo(PreviewImpl);
