// 文本插值

/** 将 {var} 和 {persistent.var} 替换为变量值 */
export function interpolate(text: string, vars: Record<string, any>, persistent: Record<string, any>): string {
  return text.replace(/\{(persistent\.)?(\w+)\}/g, (_, isPersist, name) => {
    const val = isPersist ? persistent[name] : vars[name];
    return val !== undefined ? String(val) : `{${isPersist ? 'persistent.' : ''}${name}}`;
  });
}
