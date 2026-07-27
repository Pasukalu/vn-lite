import { ViewPlugin, type ViewUpdate, type EditorView } from '@codemirror/view';
import { Decoration, type DecorationSet } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';

/**
 * VN Lite 脚本 DSL 语法高亮
 *
 * 基于 CodeMirror 6 ViewPlugin，逐行扫描装饰：
 * - @command  指令（紫色调）
 * - #label    标签（青色调）
 * - -> jump   跳转（粉色调）
 * - - option  选项（淡黄）
 * - 角色名:    说话人（加粗）
 * - // comment 注释（灰）
 */

const CLASS_MAP: Record<string, string> = {
  command: 'dsl-command',
  label: 'dsl-label',
  jump: 'dsl-jump',
  choice: 'dsl-choice',
  speaker: 'dsl-speaker',
  comment: 'dsl-comment',
  keyword: 'dsl-keyword',
  variable: 'dsl-variable',
};

function highlightLine(line: string): { cls: string; end: number } | null {
  const trimmed = line.trim();
  if (trimmed === '') return null;
  if (trimmed.startsWith('//')) return { cls: CLASS_MAP.comment, end: line.length };
  // 条件块关键字：if / elif / else / endif
  if (/^(if|elif|else|endif)\b/.test(trimmed)) return { cls: CLASS_MAP.keyword, end: line.length };
  // 变量赋值：$ var = ...
  if (trimmed.startsWith('$ ')) return { cls: CLASS_MAP.variable, end: line.length };
  if (trimmed.startsWith('@')) return { cls: CLASS_MAP.command, end: line.length };
  if (trimmed.startsWith('#')) return { cls: CLASS_MAP.label, end: line.length };
  if (trimmed.startsWith('->')) return { cls: CLASS_MAP.jump, end: line.length };
  if (/^-\s+.+->\s*\S+/.test(trimmed)) return { cls: CLASS_MAP.choice, end: line.length };
  const speakerMatch = line.match(/^(\S{1,12})\s*[:：]\s*/);
  if (speakerMatch) return { cls: CLASS_MAP.speaker, end: speakerMatch[0].length };
  return null;
}

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const { from: vpFrom, to: vpTo } = view.viewport;
  for (let pos = vpFrom; pos <= vpTo; ) {
    const line = view.state.doc.lineAt(pos);
    const result = highlightLine(line.text);
    if (result) {
      builder.add(line.from, line.from + result.end, Decoration.mark({ class: result.cls }));
    }
    pos = line.to + 1;
  }
  return builder.finish();
}

export const dslHighlight = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.viewportChanged) {
        this.decorations = buildDecorations(u.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);
