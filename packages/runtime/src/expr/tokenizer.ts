// 表达式词法分析器

export type Token = { type: 'num' | 'str' | 'id' | 'op' | 'bool'; value: any };

export function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    // 数字
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(expr[i + 1]))) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) num += expr[i++];
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    // 字符串
    if (ch === '"' || ch === "'") {
      const quote = ch; i++;
      let str = '';
      while (i < expr.length && expr[i] !== quote) str += expr[i++];
      i++; // 跳过结束引号
      tokens.push({ type: 'str', value: str });
      continue;
    }
    // 标识符 / 布尔值
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      if (id === 'true' || id === 'false') {
        tokens.push({ type: 'bool', value: id === 'true' });
      } else {
        tokens.push({ type: 'id', value: id });
      }
      continue;
    }
    // 多字符运算符
    const two = expr.slice(i, i + 2);
    if (['>=', '<=', '==', '!=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    // 单字符运算符（含逗号，用于函数参数分隔）
    if ('+-*/%><!().,'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    i++; // 跳过未知字符
  }
  return tokens;
}
