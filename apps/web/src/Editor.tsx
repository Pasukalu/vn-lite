import { useState, useCallback, useRef, useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { EditorView, keymap } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { dslHighlight } from './dsl-highlight';
import { parse } from '@vn-lite/script';
import Preview from './Preview';
import { buildShareURL } from './publish';
import { exportAndDownload } from './export';
import { ASSET_LIBRARY } from './assets';
import { SAMPLE_SCRIPT } from './sample';

/** 工具栏快捷插入项 */
const TOOLBAR_ITEMS: { label: string; insert: string; desc: string }[] = [
  { label: '@bg',      insert: '@bg ',                           desc: '背景' },
  { label: '@meta',    insert: '@meta author 作者名\n@meta version 1.0\n@meta description 作品描述\n', desc: '游戏元数据' },
  { label: '@scene',   insert: '@scene ',                        desc: '场幕切换' },
  { label: '@bgm',     insert: '@bgm ',                          desc: '音乐' },
  { label: '@sfx',     insert: '@sfx ',                          desc: '音效' },
  { label: '@char',    insert: '@char girl smile center\n',      desc: '立绘' },
  { label: '@clear',   insert: '@clear char\n',                  desc: '清场' },
  { label: '@show',    insert: '@show letter center\n',          desc: '显示图片' },
  { label: '@hide',    insert: '@hide letter\n',                 desc: '隐藏图片' },
  { label: '@shake',   insert: '@shake\n',                       desc: '震动' },
  { label: '@flash',   insert: '@flash\n',                       desc: '闪光' },
  { label: '@pause',   insert: '@pause 1.5\n',                   desc: '暂停' },
  { label: '@nvl',     insert: '@nvl on\n',                      desc: 'NVL旁白模式' },
  { label: '@window',  insert: '@window hide\n',                 desc: '对话框显隐' },
  { label: '@particle',insert: '@particle rain\n',               desc: '粒子/天气效果' },
  { label: '@sideimg', insert: '@sideimage girl\n',              desc: '侧边头像' },
  { label: '@inv',     insert: '@inventory add 毛巾 1\n',        desc: '物品栏' },
  { label: '@timed',   insert: '@timedchoice 5\n',               desc: '限时选项' },
  { label: '@transform',insert: '@transform girl scale 0.9\n',   desc: '角色变换' },
  { label: '@input',   insert: '@input name "你叫什么？" "路人"\n', desc: '文本输入' },
  { label: '@cg',      insert: '@cg cg_rain_meet\n',             desc: 'CG解锁' },
  { label: '@ach',     insert: '@achievement first_meet\n',      desc: '触发成就' },
  { label: '$ var',    insert: '$ var = 0\n',                    desc: '变量赋值' },
  { label: '$ persist',insert: '$ persistent.var = 0\n',         desc: '持久化变量' },
  { label: 'if/endif', insert: 'if condition\n  角色名: 条件成立时的台词\nendif\n', desc: '条件分支' },
  { label: 'while',    insert: 'while count > 0\n  角色名: {count}...\n  $ count = count - 1\nendwhile\n', desc: '循环' },
  { label: '#label',   insert: '#label\n',                       desc: '标签' },
  { label: '-> jump',  insert: '-> label\n',                     desc: '跳转' },
  { label: '- 选项',   insert: '- 选项文本 -> label\n',            desc: '选项' },
  { label: '{b}粗体',  insert: '{b}加粗文字{/b}',                 desc: '富文本加粗' },
  { label: '{i}斜体',  insert: '{i}斜体文字{/i}',                 desc: '富文本斜体' },
  { label: '{color}',  insert: '{color=#ff0000}彩色文字{/color}', desc: '富文本颜色' },
  { label: '@define',  insert: '@define character girl 少女 #ec5b8e\n', desc: '角色定义' },
  { label: '@ending',  insert: '@ending\n',                      desc: '结局' },
  { label: '台词',     insert: '角色名: 台词内容\n',               desc: '台词' },
];

/** CodeMirror 主题（Ren'Py 风格） */
const editorTheme = EditorView.theme({
  '&': {
    backgroundColor: '#18181f',
    color: '#e8e8ec',
    fontSize: '14px',
    height: '100%',
  },
  '.cm-content': {
    fontFamily: "'JetBrains Mono', 'SF Mono', 'Menlo', monospace",
    lineHeight: '1.7',
    padding: '16px',
  },
  '.cm-gutters': {
    backgroundColor: '#18181f',
    border: 'none',
    color: 'rgba(232,232,236,0.25)',
  },
  '.cm-activeLine': { backgroundColor: 'rgba(168,154,217,0.05)' },
  '.cm-activeLineGutter': { backgroundColor: 'rgba(168,154,217,0.08)' },
  '.cm-cursor': { borderLeftColor: '#c9a96e' },
  '.cm-selectionBackground': { backgroundColor: 'rgba(168,154,217,0.2)' },
  '.dsl-command': { color: '#a89ad9', fontWeight: '600' },
  '.dsl-label':   { color: '#6b7f99' },
  '.dsl-jump':    { color: '#c9a96e' },
  '.dsl-choice':  { color: '#d4869e' },
  '.dsl-speaker': { color: '#c9a96e', fontWeight: '600' },
  '.dsl-comment': { color: 'rgba(232,232,236,0.25)', fontStyle: 'italic' },
  '.dsl-keyword': { color: '#a89ad9', fontWeight: '600' },
  '.dsl-variable':{ color: '#7ea886', fontWeight: '600' },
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

  const parseErrors = useMemo(() => {
    try {
      const result = parse(script);
      return result.errors || [];
    } catch (e) {
      return [{ line: 0, message: String(e), severity: 'error' as const }];
    }
  }, [script]);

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
          {parseErrors.length > 0 && (
            <div className="parse-errors">
              {parseErrors.map((err, i) => (
                <div key={i} className={`parse-error parse-error-${err.severity}`}>
                  <span className="parse-error-line">L{err.line}</span>
                  <span className="parse-error-msg">{err.message}</span>
                </div>
              ))}
            </div>
          )}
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
