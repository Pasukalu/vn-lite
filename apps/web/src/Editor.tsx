import { useState, useCallback, useRef, useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { EditorView, keymap } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { dslHighlight } from './dsl-highlight';
import Preview from './Preview';
import { buildShareURL } from './publish';
import { exportAndDownload } from './export';
import { ASSET_LIBRARY } from './assets';
import { SAMPLE_SCRIPT } from './sample';

/** 工具栏快捷插入项 */
const TOOLBAR_ITEMS: { label: string; insert: string; desc: string }[] = [
  { label: '@bg',    insert: '@bg ',              desc: '背景' },
  { label: '@bgm',   insert: '@bgm ',             desc: '音乐' },
  { label: '@char',  insert: '@char girl smile center\n', desc: '立绘' },
  { label: '@clear', insert: '@clear char\n',     desc: '清场' },
  { label: '@ending',insert: '@ending\n',         desc: '结局' },
  { label: '#label', insert: '#label\n',          desc: '标签' },
  { label: '-> jump',insert: '-> label\n',        desc: '跳转' },
  { label: '- 选项', insert: '- 选项文本 -> label\n', desc: '选项' },
  { label: '台词',   insert: '角色名: 台词内容\n', desc: '台词' },
];

/** CodeMirror 主题（深色） */
const editorTheme = EditorView.theme({
  '&': {
    backgroundColor: '#1a1925',
    color: '#e0dffc',
    fontSize: '14px',
    height: '100%',
  },
  '.cm-content': {
    fontFamily: "'JetBrains Mono', 'SF Mono', 'Menlo', monospace",
    lineHeight: '1.7',
    padding: '16px',
  },
  '.cm-gutters': {
    backgroundColor: '#1a1925',
    border: 'none',
    color: '#4a4760',
  },
  '.cm-activeLine': { backgroundColor: 'rgba(109,94,252,0.06)' },
  '.cm-activeLineGutter': { backgroundColor: 'rgba(109,94,252,0.1)' },
  '.cm-cursor': { borderLeftColor: '#ec5b8e' },
  '.cm-selectionBackground': { backgroundColor: 'rgba(109,94,252,0.25)' },
  '.dsl-command': { color: '#a78bfa', fontWeight: '600' },
  '.dsl-label':   { color: '#5eead4' },
  '.dsl-jump':    { color: '#ec5b8e' },
  '.dsl-choice':  { color: '#fcd34d' },
  '.dsl-speaker': { color: '#f0abfc', fontWeight: '700' },
  '.dsl-comment': { color: '#4a4760', fontStyle: 'italic' },
});

const editorExtensions = [
  history(),
  keymap.of([...defaultKeymap, ...historyKeymap]),
  EditorView.lineWrapping,
  dslHighlight,
  editorTheme,
];

type MobileTab = 'edit' | 'preview';
type Panel = 'none' | 'assets';

export default function Editor() {
  const [script, setScript] = useState(SAMPLE_SCRIPT);
  const [shared, setShared] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>('edit');
  const [panel, setPanel] = useState<Panel>('none');
  const cmRef = useRef<EditorView | null>(null);

  const onChange = useCallback((val: string) => {
    setScript(val);
  }, []);

  const insertSnippet = useCallback((text: string) => {
    const view = cmRef.current;
    if (!view) return;
    const sel = view.state.selection.main;
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert: text },
      selection: { anchor: sel.from + text.length },
    });
    view.focus();
  }, []);

  const onPublish = useCallback(() => {
    const url = buildShareURL(script);
    setShared(url);
    navigator.clipboard?.writeText(url).catch(() => {});
  }, [script]);

  const onExport = useCallback(() => {
    exportAndDownload(script);
  }, [script]);

  const preview = useMemo(() => <Preview script={script} />, [script]);

  return (
    <div className="editor-layout">
      <header className="editor-header">
        <div className="editor-brand">
          <span className="editor-logo">VN&nbsp;Lite</span>
          <span className="editor-subtitle">编辑器</span>
        </div>
        <div className="editor-header-actions">
          <button className="header-link" onClick={() => setPanel(panel === 'assets' ? 'none' : 'assets')}>
            素材库
          </button>
          <button
            className="header-link"
            onClick={() => {
              const url = buildShareURL(script);
              window.open(url, '_blank');
            }}
          >
            全屏预览
          </button>
          <button className="header-link" onClick={onExport}>
            导出 HTML
          </button>
          <button className="publish-btn" onClick={onPublish}>
            发布 & 生成链接
          </button>
        </div>
      </header>

      <div className="editor-toolbar">
        {TOOLBAR_ITEMS.map((item) => (
          <button
            key={item.label}
            className="tool-btn"
            title={item.desc}
            onClick={() => insertSnippet(item.insert)}
          >
            {item.label}
          </button>
        ))}
        <div className="toolbar-spacer" />
        <div className="mobile-tabs">
          <button
            className={`mobile-tab ${mobileTab === 'edit' ? 'active' : ''}`}
            onClick={() => setMobileTab('edit')}
          >编辑</button>
          <button
            className={`mobile-tab ${mobileTab === 'preview' ? 'active' : ''}`}
            onClick={() => setMobileTab('preview')}
          >预览</button>
        </div>
      </div>

      <div className="editor-body">
        <div className={`editor-pane ${mobileTab === 'edit' ? 'show' : ''}`}>
          <CodeMirror
            value={script}
            onChange={onChange}
            extensions={editorExtensions}
            onCreateEditor={(view) => { cmRef.current = view; }}
            basicSetup={{
              lineNumbers: true,
              highlightActiveLine: true,
              highlightActiveLineGutter: true,
              foldGutter: false,
              autocompletion: false,
              searchKeymap: false,
            }}
          />
        </div>
        {panel === 'assets' && (
          <div className="assets-panel">
            <div className="assets-panel-header">
              <span>素材库</span>
              <button className="assets-close" onClick={() => setPanel('none')}>✕</button>
            </div>
            <div className="assets-content">
              <div className="assets-section">
                <div className="assets-section-title">背景</div>
                <div className="assets-grid">
                  {ASSET_LIBRARY.backgrounds.map((bg) => (
                    <button
                      key={bg.id}
                      className="asset-card"
                      style={{ background: bg.css }}
                      title={bg.name}
                      onClick={() => insertSnippet(`@bg ${bg.id}\n`)}
                    >
                      <span className="asset-label">{bg.name}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="assets-section">
                <div className="assets-section-title">角色</div>
                <div className="assets-grid">
                  {ASSET_LIBRARY.characters.map((ch) => (
                    <button
                      key={ch.id}
                      className="asset-card char-card"
                      title={ch.name}
                      onClick={() => insertSnippet(`@char ${ch.id} smile center\n`)}
                    >
                      <span className="asset-label">{ch.name} ({ch.id})</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="assets-section">
                <div className="assets-section-title">音乐</div>
                <div className="assets-grid">
                  {ASSET_LIBRARY.bgms.map((bgm) => (
                    <button
                      key={bgm.id}
                      className="asset-card bgm-card"
                      title={bgm.mood}
                      onClick={() => insertSnippet(`@bgm ${bgm.id}\n`)}
                    >
                      <span className="asset-label">♪ {bgm.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        <div className={`preview-pane ${mobileTab === 'preview' ? 'show' : ''}`}>
          <div className="preview-wrapper">
            {preview}
          </div>
        </div>
      </div>

      {shared && (
        <div className="publish-modal" onClick={() => setShared(null)}>
          <div className="publish-card" onClick={(e) => e.stopPropagation()}>
            <div className="publish-title">链接已生成（已复制到剪贴板）</div>
            <textarea className="publish-url" readOnly value={shared} rows={3} />
            <div className="publish-actions">
              <a className="publish-open" href={shared} target="_blank" rel="noopener">打开播放</a>
              <button className="publish-close" onClick={() => setShared(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
