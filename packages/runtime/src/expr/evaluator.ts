// 递归下降表达式求值器（安全，无 eval）

import { tokenize } from './tokenizer';
import type { Token } from './tokenizer';

export class ExprEvaluator {
  private tokens: Token[];
  private pos = 0;
  private vars: Record<string, any>;
  private persistent: Record<string, any>;

  constructor(tokens: Token[], vars: Record<string, any>, persistent: Record<string, any>) {
    this.tokens = tokens;
    this.vars = vars;
    this.persistent = persistent;
  }

  static eval(expr: string, vars: Record<string, any>, persistent: Record<string, any> = {}): any {
    const tokens = tokenize(expr);
    if (tokens.length === 0) return undefined;
    const ev = new ExprEvaluator(tokens, vars, persistent);
    return ev.parseExpr();
  }

  private peek(): Token | undefined { return this.tokens[this.pos]; }
  private next(): Token | undefined { return this.tokens[this.pos++]; }

  private parseExpr(): any { return this.parseOr(); }

  private parseOr(): any {
    let left = this.parseAnd();
    while (this.peek()?.value === '||') {
      this.next();
      const right = this.parseAnd();
      left = left || right;
    }
    return left;
  }

  private parseAnd(): any {
    let left = this.parseEq();
    while (this.peek()?.value === '&&') {
      this.next();
      const right = this.parseEq();
      left = left && right;
    }
    return left;
  }

  private parseEq(): any {
    let left = this.parseCmp();
    while (this.peek()?.value === '==' || this.peek()?.value === '!=') {
      const op = this.next()!.value;
      const right = this.parseCmp();
      left = op === '==' ? left === right : left !== right;
    }
    return left;
  }

  private parseCmp(): any {
    let left = this.parseAdd();
    while (['>', '<', '>=', '<='].includes(this.peek()?.value)) {
      const op = this.next()!.value;
      const right = this.parseAdd();
      switch (op) {
        case '>': left = left > right; break;
        case '<': left = left < right; break;
        case '>=': left = left >= right; break;
        case '<=': left = left <= right; break;
      }
    }
    return left;
  }

  private parseAdd(): any {
    let left = this.parseMul();
    while (this.peek()?.value === '+' || this.peek()?.value === '-') {
      const op = this.next()!.value;
      const right = this.parseMul();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseMul(): any {
    let left = this.parseUnary();
    while (['*', '/', '%'].includes(this.peek()?.value)) {
      const op = this.next()!.value;
      const right = this.parseUnary();
      switch (op) {
        case '*': left = left * right; break;
        case '/': left = left / right; break;
        case '%': left = left % right; break;
      }
    }
    return left;
  }

  private parseUnary(): any {
    if (this.peek()?.value === '!') { this.next(); return !this.parseUnary(); }
    if (this.peek()?.value === '-') { this.next(); return -this.parseUnary(); }
    return this.parsePrimary();
  }

  private parsePrimary(): any {
    const tok = this.next();
    if (!tok) return undefined;
    if (tok.type === 'num' || tok.type === 'str' || tok.type === 'bool') return tok.value;
    if (tok.type === 'id') {
      // 检查是否是 persistent.xxx
      if (tok.value === 'persistent' && this.peek()?.value === '.') {
        this.next(); // 消费 '.'
        const varTok = this.next();
        if (varTok?.type === 'id') {
          return this.persistent[varTok.value] ?? 0;
        }
        return undefined;
      }
      // 检查是否是函数调用
      if (this.peek()?.value === '(') {
        this.next(); // 消费 '('
        const args: any[] = [];
        if (this.peek()?.value !== ')') {
          args.push(this.parseExpr());
          while (this.peek()?.value === ',') {
            this.next();
            args.push(this.parseExpr());
          }
        }
        if (this.peek()?.value === ')') this.next();
        return this.callFunction(tok.value, args);
      }
      return this.vars[tok.value] ?? 0;
    }
    if (tok.value === '(') {
      const val = this.parseExpr();
      if (this.peek()?.value === ')') this.next();
      return val;
    }
    return undefined;
  }

  /** 内置函数调用 */
  private callFunction(name: string, args: any[]): any {
    switch (name) {
      case 'random': {
        const min = args[0] ?? 0;
        const max = args[1] ?? 100;
        return Math.floor(Math.random() * (max - min + 1)) + min;
      }
      case 'len':
        return args[0] != null ? String(args[0]).length : 0;
      case 'upper':
        return args[0] != null ? String(args[0]).toUpperCase() : '';
      case 'lower':
        return args[0] != null ? String(args[0]).toLowerCase() : '';
      case 'abs':
        return Math.abs(args[0] ?? 0);
      case 'floor':
        return Math.floor(args[0] ?? 0);
      case 'ceil':
        return Math.ceil(args[0] ?? 0);
      case 'round':
        return Math.round(args[0] ?? 0);
      case 'min':
        return Math.min(...args);
      case 'max':
        return Math.max(...args);
      case 'str':
        return args[0] != null ? String(args[0]) : '';
      case 'int':
        return parseInt(args[0] ?? '0', 10);
      case 'has_item': {
        // has_item("item_id") - 检查物品栏是否有该物品
        return this.vars[`__inv_${args[0]}`] ? 1 : 0;
      }
      default:
        return undefined;
    }
  }
}
