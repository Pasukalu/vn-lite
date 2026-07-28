// @vn-lite/runtime — 视觉小说运行时引擎
// 公开导出：Engine 类 + 表达式求值器 + 文本插值

export { Engine } from './engine';
export { ExprEvaluator } from './expr/evaluator';
export { interpolate } from './expr/interpolate';
export { tokenize } from './expr/tokenizer';
export type { Token } from './expr/tokenizer';
