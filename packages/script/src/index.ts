import type {
  Script, ScriptNode, ChoiceOption, CommandKind,
  TransitionType, CharacterDef, IfNode, AchievementDef,
  WhileNode, InputNode, ParseError, GameMetadata
} from '@vn-lite/shared';
import { TRANSITION_TYPES } from '@vn-lite/shared';

/**
 * 增强脚本格式（Ren'Py 启发的文本 DSL）：
 *
 *   @title 标题                    设置作品标题
 *   @meta <field> <value>          游戏元数据（author/version/description/language/year/tags/cover）
 *   @define character id 名称 #色   定义角色（颜色用于名字标签）
 *   @define achievement id 名称 描述 定义成就
 *   @define cg id 名称              定义 CG 图鉴条目
 *   @bg <id> [:dissolve 0.5]       设置背景（可带过渡效果）
 *   @scene <id> [:fade 1.0]        场幕切换（清场+换背景+过渡）
 *   @bgm <id>                      播放 BGM
 *   @sfx <id>                      播放音效（一次性）
 *   @voice <id>                    播放语音
 *   @stop [bgm|sfx|voice|all]      停止音频
 *   @char <id> <表情> <位置> [:过渡] 显示/更新立绘
 *   @clear [char|bg|all]           清除舞台
 *   @show <id> [位置]              显示图片覆盖层
 *   @hide <id>                     隐藏图片覆盖层
 *   @shake                         屏幕震动效果
 *   @flash                         闪光效果
 *   @pause <秒>                    暂停（自动继续）
 *   @ending                        标记结局
 *   @history on|off                控制历史记录
 *   @call <label>                  调用子程序
 *   @return                        从子程序返回
 *   @nvl on|off|clear              NVL 旁白模式控制
 *   @window show|hide              对话框显示/隐藏
 *   @achievement <id>              触发成就
 *   @cg <id>                       标记当前 CG（用于图鉴解锁）
 *   @input <var> "提示" ["默认值"]  文本输入（等待玩家输入）
 *   @particle rain|snow|sakura|firefly|off  粒子/天气效果
 *   @sideimage <char_id>           设置侧边头像（角色立绘显示在对话框旁）
 *   @sideimage off                 清除侧边头像
 *   @inventory add <item> [count]  添加物品到物品栏
 *   @inventory remove <item> [count] 移除物品
 *   @timedchoice <秒>              设置下一个选项的倒计时
 *   @transform <char_id> <prop> <value>  角色变换（scale/alpha/x/y/rotate）
 *   @video <id>                    播放视频
 *   @weather rain|snow|clear       天气效果（等同于 @particle）
 *
 *   $ var = expression             变量赋值（支持 + - * / > < == 等表达式）
 *   $ persistent.var = expression  持久化变量赋值（跨周目保存）
 *   if condition                   条件块开始
 *   elif condition                 否则如果
 *   else                           否则
 *   endif                          条件块结束
 *   while condition                循环块开始
 *   endwhile                       循环块结束
 *
 *   表达式内置函数：
 *   random(min, max)               随机整数
 *   len(str)                       字符串长度
 *   upper(str) / lower(str)        大小写转换
 *   abs(n) / floor(n) / ceil(n)    数学函数
 *
 *   #<label>                       定义跳转锚点
 *   -> <label>                     无条件跳转
 *   - 选项文本 -> label [if cond]   选项（连续多行合并，可带条件）
 *   角色名: 台词                    带说话人的台词（支持 {var} 插值）
 *   纯文本行                        无说话人的台词
 *   // 注释                        单行注释
 *   空行                            忽略
 *
 * 富文本标签（在台词中内联使用）：
 *   {b}加粗{/b}                    加粗文本
 *   {i}斜体{/i}                    斜体文本
 *   {color=#ff0000}红色文字{/color}  颜色文字
 *   {size=20}大字{/size}           指定字号
 *   {s}震动{/s}                    震动效果文字
 */

// TRANSITION_TYPES 从 @vn-lite/shared 导入，消除重复维护

/** 解析过渡效果后缀：`:dissolve` 或 `:dissolve 0.5` */
function parseTransition(rest: string): { transition?: TransitionType; duration?: number; cleanArgs: string } {
  const match = rest.match(/:([a-z]+)(?:\s+(\d+(?:\.\d+)?))?/);
  if (!match) return { cleanArgs: rest };
  const type = match[1];
  if (!TRANSITION_TYPES.has(type)) return { cleanArgs: rest };
  const duration = match[2] ? parseFloat(match[2]) : undefined;
  const cleanArgs = rest.slice(0, match.index).trim() + rest.slice(match.index! + match[0].length).trim();
  return { transition: type as TransitionType, duration, cleanArgs };
}

/** 解析选项条件后缀：`if condition` */
function parseChoiceCondition(rest: string): { text: string; target: string; condition?: string } {
  const ifMatch = rest.match(/\s+if\s+(.+)$/);
  let condition: string | undefined;
  let cleanRest = rest;
  if (ifMatch) {
    condition = ifMatch[1].trim();
    cleanRest = rest.slice(0, ifMatch.index);
  }
  const choiceMatch = cleanRest.match(/^(.+?)\s*->\s*(\S+)\s*$/);
  if (!choiceMatch) return { text: cleanRest, target: '', condition };
  return { text: choiceMatch[1].trim(), target: choiceMatch[2], condition };
}

export function parse(source: string): Script {
  const lines = source.split(/\r?\n/);
  const nodes: ScriptNode[] = [];
  const errors: ParseError[] = [];
  let title = 'Untitled';
  const characters: Record<string, CharacterDef> = {};
  const achievements: Record<string, AchievementDef> = {};
  const cgs: Record<string, string> = {};
  const metadata: GameMetadata = {};

  // 统一作用域栈：用于 if/elif/else/endif 和 while/endwhile 嵌套（含交叉嵌套）
  type Scope =
    | { type: 'if'; node: IfNode; collecting: ScriptNode[] | undefined }
    | { type: 'while'; node: WhileNode; body: ScriptNode[] };
  const scopeStack: Scope[] = [];

  /** 将节点推入当前收集目标（最内层作用域或顶层） */
  function pushNode(node: ScriptNode) {
    if (scopeStack.length > 0) {
      const top = scopeStack[scopeStack.length - 1];
      if (top.type === 'while') {
        top.body.push(node);
      } else if (top.collecting) {
        top.collecting.push(node);
      }
      // else: if 作用域但还没进入任何分支，丢弃
    } else {
      nodes.push(node);
    }
  }

  /** 获取当前作用域的最后一个节点（用于选项合并） */
  function lastNodeInScope(): ScriptNode | undefined {
    if (scopeStack.length > 0) {
      const top = scopeStack[scopeStack.length - 1];
      if (top.type === 'while') {
        return top.body[top.body.length - 1];
      } else if (top.collecting) {
        return top.collecting[top.collecting.length - 1];
      }
    }
    return nodes[nodes.length - 1];
  }

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const raw = lines[lineIdx];
    const line = raw.trim();
    if (line === '' || line.startsWith('//')) continue;

    // ===== 条件块控制 =====
    if (line.startsWith('if ')) {
      const condition = line.slice(3).trim();
      const ifNode: IfNode = { type: 'if', branches: [], elseBody: undefined };
      ifNode.branches.push({ condition, body: [] });
      scopeStack.push({ type: 'if', node: ifNode, collecting: ifNode.branches[0].body });
      continue;
    }
    if (line.startsWith('elif ')) {
      const top = scopeStack[scopeStack.length - 1];
      if (!top || top.type !== 'if') {
        errors.push({ line: lineIdx + 1, message: `elif 没有匹配的 if 块`, severity: 'error' });
        continue;
      }
      const condition = line.slice(5).trim();
      const branch = { condition, body: [] };
      top.node.branches.push(branch);
      top.collecting = branch.body;
      continue;
    }
    if (line === 'else') {
      const top = scopeStack[scopeStack.length - 1];
      if (!top || top.type !== 'if') {
        errors.push({ line: lineIdx + 1, message: `else 没有匹配的 if 块`, severity: 'error' });
        continue;
      }
      top.node.elseBody = [];
      top.collecting = top.node.elseBody;
      continue;
    }
    if (line === 'endif') {
      const top = scopeStack.pop();
      if (!top || top.type !== 'if') {
        errors.push({ line: lineIdx + 1, message: `endif 没有匹配的 if 块`, severity: 'error' });
        continue;
      }
      pushNode(top.node);
      continue;
    }

    // ===== While 循环 =====
    if (line.startsWith('while ')) {
      const condition = line.slice(6).trim();
      const whileNode: WhileNode = { type: 'while', condition, body: [] };
      scopeStack.push({ type: 'while', node: whileNode, body: whileNode.body });
      continue;
    }
    if (line === 'endwhile') {
      const top = scopeStack.pop();
      if (!top || top.type !== 'while') {
        errors.push({ line: lineIdx + 1, message: `endwhile 没有匹配的 while 块`, severity: 'error' });
        continue;
      }
      pushNode(top.node);
      continue;
    }

    // ===== 变量赋值 =====
    if (line.startsWith('$ ')) {
      const expr = line.slice(2).trim();
      // 持久化变量：$ persistent.var = expr
      const persistMatch = expr.match(/^persistent\.(\w+)\s*=\s*(.+)$/);
      if (persistMatch) {
        pushNode({ type: 'assign', variable: persistMatch[1], expression: persistMatch[2], persistent: true });
        continue;
      }
      const eqMatch = expr.match(/^(\w+)\s*=\s*(.+)$/);
      if (eqMatch) {
        pushNode({ type: 'assign', variable: eqMatch[1], expression: eqMatch[2] });
        continue;
      }
    }

    // ===== 指令 =====
    if (line.startsWith('@')) {
      const [cmd, ...restParts] = line.slice(1).split(/\s+/);
      const restStr = restParts.join(' ');

      if (cmd === 'title') {
        title = restStr || 'Untitled';
        continue;
      }

      if (cmd === 'define') {
        // @define character id 名称 #color
        const charMatch = restStr.match(/^character\s+(\w+)\s+(.+?)(?:\s+(#[0-9a-fA-F]{3,8}))?$/);
        if (charMatch) {
          characters[charMatch[1]] = { name: charMatch[2], color: charMatch[3] };
          continue;
        }
        // @define achievement id 名称 描述 [hidden]
        const achMatch = restStr.match(/^achievement\s+(\w+)\s+(.+?)\s+(.+)$/);
        if (achMatch) {
          let desc = achMatch[3];
          let hidden = false;
          if (desc.endsWith(' hidden')) {
            hidden = true;
            desc = desc.slice(0, -7);
          }
          achievements[achMatch[1]] = { name: achMatch[2], description: desc, ...(hidden ? { hidden } : {}) };
          continue;
        }
        // @define achievement id 名称（无描述）
        const achShortMatch = restStr.match(/^achievement\s+(\w+)\s+(.+)$/);
        if (achShortMatch) {
          achievements[achShortMatch[1]] = { name: achShortMatch[2], description: '' };
          continue;
        }
        // @define cg id 名称
        const cgMatch = restStr.match(/^cg\s+(\w+)\s+(.+)$/);
        if (cgMatch) {
          cgs[cgMatch[1]] = cgMatch[2];
          continue;
        }
        continue;
      }

      // @meta <field> <value> — 游戏元数据
      if (cmd === 'meta') {
        const metaMatch = restStr.match(/^(\w+)\s+(.+)$/);
        if (metaMatch) {
          const field = metaMatch[1];
          const value = metaMatch[2].trim();
          switch (field) {
            case 'author':
              metadata.author = value;
              break;
            case 'version':
              metadata.version = value;
              break;
            case 'description':
              metadata.description = value;
              break;
            case 'language':
              metadata.language = value;
              break;
            case 'year':
              metadata.year = value;
              break;
            case 'tags':
              metadata.tags = value.split(/[,，]/).map(t => t.trim()).filter(Boolean);
              break;
            case 'cover':
              metadata.cover = value;
              break;
          }
        }
        continue;
      }

      // @input <var> "提示" ["默认值"]  或  @input persistent.<var> "提示" ["默认值"]
      if (cmd === 'input') {
        const persistInputMatch = restStr.match(/^persistent\.(\w+)\s+"([^"]*)"(?:\s+"([^"]*)")?$/);
        if (persistInputMatch) {
          const inputNode: InputNode = {
            type: 'input',
            variable: persistInputMatch[1],
            prompt: persistInputMatch[2],
            defaultValue: persistInputMatch[3],
            persistent: true,
          };
          pushNode(inputNode);
          continue;
        }
        const inputMatch = restStr.match(/^(\w+)\s+"([^"]*)"(?:\s+"([^"]*)")?$/);
        if (inputMatch) {
          const inputNode: InputNode = {
            type: 'input',
            variable: inputMatch[1],
            prompt: inputMatch[2],
            defaultValue: inputMatch[3],
          };
          pushNode(inputNode);
          continue;
        }
        // 语法错误：报告并跳过，不落入通用指令解析
        errors.push({
          line: lineIdx + 1,
          message: `@input 语法错误: "${restStr}"。正确格式: @input <变量名> "提示文本" ["默认值"]`,
          severity: 'error',
        });
        continue;
      }

      // 解析过渡效果
      const { transition, duration, cleanArgs } = parseTransition(restStr);
      const args = cleanArgs.split(/\s+/).filter(Boolean);

      pushNode({
        type: 'command',
        kind: cmd as CommandKind,
        args,
        raw: line,
        transition,
        transitionDuration: duration,
      });
      continue;
    }

    // ===== label =====
    if (line.startsWith('#')) {
      pushNode({ type: 'label', name: line.slice(1).trim() });
      continue;
    }

    // ===== 无条件跳转 =====
    if (line.startsWith('->')) {
      pushNode({ type: 'jump', target: line.slice(2).trim() });
      continue;
    }

    // ===== 选项：- 文本 -> label [if condition] =====
    if (line.startsWith('- ')) {
      const parsed = parseChoiceCondition(line.slice(2));
      const opt: ChoiceOption = { text: parsed.text, target: parsed.target, condition: parsed.condition };
      const last = lastNodeInScope();
      if (last && last.type === 'choice') {
        last.options.push(opt);
      } else {
        pushNode({ type: 'choice', options: [opt] });
      }
      continue;
    }

    // ===== 带说话人的台词：角色名: 台词 =====
    const speakerMatch = line.match(/^([^\s:：]{1,12})\s*[:：]\s*(.+)$/);
    if (speakerMatch) {
      pushNode({ type: 'dialogue', speaker: speakerMatch[1], text: speakerMatch[2] });
      continue;
    }

    // ===== 纯台词 =====
    pushNode({ type: 'dialogue', text: line });
  }

  // 检查未闭合的作用域块
  for (const scope of scopeStack) {
    if (scope.type === 'if') {
      errors.push({
        line: lines.length,
        message: `if 块缺少 endif 闭合`,
        severity: 'error',
      });
      // 仍然将未闭合的 if 节点推入，避免内容丢失
      pushNode(scope.node);
    } else if (scope.type === 'while') {
      errors.push({
        line: lines.length,
        message: `while 块缺少 endwhile 闭合`,
        severity: 'error',
      });
      pushNode(scope.node);
    }
  }

  // 建立 label → index 映射（只在顶层 nodes 中查找）
  const labels: Record<string, number> = {};
  nodes.forEach((n, i) => {
    if (n.type === 'label') labels[n.name] = i;
  });

  return { title, nodes, labels, characters, achievements, cgs, metadata: Object.keys(metadata).length > 0 ? metadata : undefined, errors };
}
