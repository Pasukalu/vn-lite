import { describe, it, expect } from 'vitest';
import { parse } from './index';

describe('parse — 基础解析', () => {
  it('空脚本应返回默认标题与空节点列表', () => {
    const result = parse('');
    expect(result.title).toBe('Untitled');
    expect(result.nodes).toHaveLength(0);
    expect(result.labels).toEqual({});
  });

  it('只有注释和空行时也应返回空节点', () => {
    const result = parse('// 这是一行注释\n\n   \n// 另一行注释');
    expect(result.nodes).toHaveLength(0);
  });

  it('@title 指令设置标题', () => {
    const result = parse('@title 雨夜便利店');
    expect(result.title).toBe('雨夜便利店');
  });

  it('@title 空标题回退为 Untitled', () => {
    const result = parse('@title');
    expect(result.title).toBe('Untitled');
  });
});

describe('parse — 指令节点', () => {
  it('@bg 指令生成 command 节点', () => {
    const result = parse('@bg cafe_night');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0]).toEqual({
      type: 'command',
      kind: 'bg',
      args: ['cafe_night'],
      raw: '@bg cafe_night',
    });
  });

  it('@bgm 指令生成 command 节点', () => {
    const result = parse('@bgm rain_loop');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'bgm', args: ['rain_loop'] });
  });

  it('@char 指令带三个参数', () => {
    const result = parse('@char girl smile center');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'char',
      args: ['girl', 'smile', 'center'],
    });
  });

  it('@char 缺省表情和位置时 args 只有一个元素', () => {
    const result = parse('@char girl');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'char',
      args: ['girl'],
    });
  });

  it('@clear 指令', () => {
    const result = parse('@clear char');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'clear', args: ['char'] });
  });

  it('@ending 指令', () => {
    const result = parse('@ending');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'ending', args: [] });
  });
});

describe('parse — 台词节点', () => {
  it('带说话人的台词（冒号分隔）', () => {
    const result = parse('凛: 今天天气真好。');
    expect(result.nodes[0]).toEqual({
      type: 'dialogue',
      speaker: '凛',
      text: '今天天气真好。',
    });
  });

  it('带说话人的台词（中文冒号）', () => {
    const result = parse('凛：今天天气真好。');
    expect(result.nodes[0]).toEqual({
      type: 'dialogue',
      speaker: '凛',
      text: '今天天气真好。',
    });
  });

  it('无说话人的纯文本台词', () => {
    const result = parse('夜幕降临，街灯亮起。');
    expect(result.nodes[0]).toEqual({
      type: 'dialogue',
      text: '夜幕降临，街灯亮起。',
    });
  });

  it('说话人名称上限 12 字符', () => {
    const longName = '这是一个非常长的角色名字超长';
    const result = parse(`${longName}: 台词`);
    // 超过 12 字符不匹配 speaker 模式，作为纯台词处理
    expect(result.nodes[0]).toEqual({
      type: 'dialogue',
      text: `${longName}: 台词`,
    });
  });
});

describe('parse — 跳转与标签', () => {
  it('#label 生成 label 节点', () => {
    const result = parse('#start');
    expect(result.nodes[0]).toEqual({ type: 'label', name: 'start' });
  });

  it('-> label 生成 jump 节点', () => {
    const result = parse('-> start');
    expect(result.nodes[0]).toEqual({ type: 'jump', target: 'start' });
  });

  it('labels 映射记录正确的节点索引', () => {
    const result = parse('@bg scene1\n#middle\n凛: 你好');
    expect(result.labels).toEqual({ middle: 1 });
  });

  it('多个 label 各自映射到正确索引', () => {
    const result = parse('#a\n@bg x\n#b\n@c\n#d');
    expect(result.labels).toEqual({ a: 0, b: 2, d: 4 });
  });
});

describe('parse — 选项节点', () => {
  it('单个选项生成 choice 节点', () => {
    const result = parse('- 开门 -> open_door');
    expect(result.nodes[0]).toEqual({
      type: 'choice',
      options: [{ text: '开门', target: 'open_door' }],
    });
  });

  it('连续多个选项合并为一个 choice 节点', () => {
    const result = parse('- 选项A -> path_a\n- 选项B -> path_b\n- 选项C -> path_c');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].type).toBe('choice');
    if (result.nodes[0].type === 'choice') {
      expect(result.nodes[0].options).toHaveLength(3);
      expect(result.nodes[0].options[0]).toEqual({ text: '选项A', target: 'path_a' });
      expect(result.nodes[0].options[2]).toEqual({ text: '选项C', target: 'path_c' });
    }
  });

  it('选项之间插入非选项行会断开合并', () => {
    const result = parse('- 选项A -> a\n凛: 你确定吗？\n- 选项B -> b');
    expect(result.nodes).toHaveLength(3);
    expect(result.nodes[0].type).toBe('choice');
    expect(result.nodes[1].type).toBe('dialogue');
    expect(result.nodes[2].type).toBe('choice');
  });
});

describe('parse — 完整脚本', () => {
  const fullScript = `@title 雨夜
@bg cafe_night
@bgm rain
// 开场
凛: 欢迎光临。
#start
- 买咖啡 -> buy
- 只是躲雨 -> hide
#buy
凛: 好的，请稍等。
@ending
#hide
凛: ……那边有座位。
@ending`;

  it('解析完整脚本的节点数量', () => {
    const result = parse(fullScript);
    // @title 被消费不计入 nodes
    // @bg, @bgm, dialogue, label, choice, label, dialogue, @ending, label, dialogue, @ending = 11
    expect(result.nodes).toHaveLength(11);
  });

  it('解析完整脚本的标题', () => {
    const result = parse(fullScript);
    expect(result.title).toBe('雨夜');
  });

  it('解析完整脚本的所有 label', () => {
    const result = parse(fullScript);
    expect(Object.keys(result.labels)).toHaveLength(3);
    expect(result.labels).toHaveProperty('start');
    expect(result.labels).toHaveProperty('buy');
    expect(result.labels).toHaveProperty('hide');
  });

  it('选项组包含两个选项', () => {
    const result = parse(fullScript);
    const choiceNode = result.nodes.find((n) => n.type === 'choice');
    expect(choiceNode).toBeDefined();
    if (choiceNode?.type === 'choice') {
      expect(choiceNode.options).toHaveLength(2);
    }
  });
});

// ===== Phase 5+: 增强语法测试 =====

describe('parse — 变量赋值', () => {
  it('$ var = expression 生成 assign 节点', () => {
    const result = parse('$ trust = 0');
    expect(result.nodes[0]).toEqual({
      type: 'assign',
      variable: 'trust',
      expression: '0',
    });
  });

  it('$ var = a + b 解析表达式部分', () => {
    const result = parse('$ score = trust + 10');
    expect(result.nodes[0]).toMatchObject({
      type: 'assign',
      variable: 'score',
      expression: 'trust + 10',
    });
  });

  it('$ var = true 解析布尔值', () => {
    const result = parse('$ met = true');
    expect(result.nodes[0]).toMatchObject({
      type: 'assign',
      variable: 'met',
      expression: 'true',
    });
  });

  it('不带等号的 $ 行回退为纯台词', () => {
    const result = parse('$ just text');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].type).toBe('dialogue');
  });
});

describe('parse — 条件块 if/elif/else/endif', () => {
  it('简单 if 块', () => {
    const result = parse('if trust > 5\n凛: 好感高\nendif');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].type).toBe('if');
    if (result.nodes[0].type === 'if') {
      expect(result.nodes[0].branches).toHaveLength(1);
      expect(result.nodes[0].branches[0].condition).toBe('trust > 5');
      expect(result.nodes[0].branches[0].body).toHaveLength(1);
      expect(result.nodes[0].elseBody).toBeUndefined();
    }
  });

  it('if/elif/else 完整结构', () => {
    const result = parse([
      'if trust > 10',
      '凛: 高',
      'elif trust > 5',
      '凛: 中',
      'else',
      '凛: 低',
      'endif',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'if') {
      expect(result.nodes[0].branches).toHaveLength(2);
      expect(result.nodes[0].branches[0].condition).toBe('trust > 10');
      expect(result.nodes[0].branches[1].condition).toBe('trust > 5');
      expect(result.nodes[0].elseBody).toHaveLength(1);
    }
  });

  it('嵌套 if 块', () => {
    const result = parse([
      'if a > 0',
      'if b > 0',
      '凛: 都正',
      'endif',
      'endif',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'if') {
      const inner = result.nodes[0].branches[0].body[0];
      expect(inner.type).toBe('if');
    }
  });

  it('if 块内的选项节点正确归属分支体', () => {
    const result = parse([
      'if trust > 5',
      '- 选项A -> path_a',
      '- 选项B -> path_b',
      'endif',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'if') {
      const body = result.nodes[0].branches[0].body;
      expect(body).toHaveLength(1);
      expect(body[0].type).toBe('choice');
    }
  });
});

describe('parse — 过渡效果', () => {
  it('@bg 带过渡效果', () => {
    const result = parse('@bg cafe_night :dissolve');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'bg',
      args: ['cafe_night'],
      transition: 'dissolve',
    });
  });

  it('@bg 带过渡效果和时长', () => {
    const result = parse('@bg cafe_night :fade 1.5');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'bg',
      args: ['cafe_night'],
      transition: 'fade',
      transitionDuration: 1.5,
    });
  });

  it('@scene 带过渡效果', () => {
    const result = parse('@scene starry :dissolve 2.0');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'scene',
      args: ['starry'],
      transition: 'dissolve',
      transitionDuration: 2.0,
    });
  });

  it('@char 带过渡效果', () => {
    const result = parse('@char girl smile center :dissolve 0.5');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'char',
      args: ['girl', 'smile', 'center'],
      transition: 'dissolve',
      transitionDuration: 0.5,
    });
  });

  it('未知过渡类型不解析为 transition', () => {
    const result = parse('@bg cafe_night :unknown');
    expect(result.nodes[0]).toMatchObject({
      type: 'command',
      kind: 'bg',
    });
    expect((result.nodes[0] as any).transition).toBeUndefined();
  });
});

describe('parse — 选项条件', () => {
  it('选项带 if 条件', () => {
    const result = parse('- 问问故事 -> story if trust > 0');
    expect(result.nodes[0].type).toBe('choice');
    if (result.nodes[0].type === 'choice') {
      expect(result.nodes[0].options[0]).toEqual({
        text: '问问故事',
        target: 'story',
        condition: 'trust > 0',
      });
    }
  });

  it('混合有条件和无条件选项', () => {
    const result = parse([
      '- 普通选项 -> a',
      '- 条件选项 -> b if trust > 5',
    ].join('\n'));
    if (result.nodes[0].type === 'choice') {
      expect(result.nodes[0].options[0].condition).toBeUndefined();
      expect(result.nodes[0].options[1].condition).toBe('trust > 5');
    }
  });
});

describe('parse — 角色定义', () => {
  it('@define character 定义角色名称和颜色', () => {
    const result = parse('@define character girl 少女 #ec5b8e');
    expect(result.characters.girl).toEqual({ name: '少女', color: '#ec5b8e' });
  });

  it('@define character 不带颜色', () => {
    const result = parse('@define character boy 少年');
    expect(result.characters.boy).toEqual({ name: '少年' });
    expect(result.characters.boy.color).toBeUndefined();
  });

  it('@define 不生成 nodes', () => {
    const result = parse('@define character girl 少女 #ec5b8e');
    expect(result.nodes).toHaveLength(0);
  });
});

describe('parse — 新增指令', () => {
  it('@sfx 指令', () => {
    const result = parse('@sfx door');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'sfx', args: ['door'] });
  });

  it('@voice 指令', () => {
    const result = parse('@voice line_01');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'voice', args: ['line_01'] });
  });

  it('@stop bgm 指令', () => {
    const result = parse('@stop bgm');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'stop', args: ['bgm'] });
  });

  it('@shake 指令', () => {
    const result = parse('@shake');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'shake', args: [] });
  });

  it('@flash 指令', () => {
    const result = parse('@flash');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'flash', args: [] });
  });

  it('@pause 指令', () => {
    const result = parse('@pause 2.5');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'pause', args: ['2.5'] });
  });

  it('@scene 指令', () => {
    const result = parse('@scene dark_room');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'scene', args: ['dark_room'] });
  });

  it('@history on/off 指令', () => {
    expect(parse('@history on').nodes[0]).toMatchObject({ type: 'command', kind: 'history', args: ['on'] });
    expect(parse('@history off').nodes[0]).toMatchObject({ type: 'command', kind: 'history', args: ['off'] });
  });

  it('@call 指令', () => {
    const result = parse('@call sub_routine');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'call', args: ['sub_routine'] });
  });

  it('@return 指令', () => {
    const result = parse('@return');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'return', args: [] });
  });
});

// ===== Phase 9+: 持久化变量 / NVL / 图片层 / 成就 / CG =====

describe('parse — 持久化变量赋值', () => {
  it('$ persistent.var = expr 生成 persistent assign 节点', () => {
    const result = parse('$ persistent.played = true');
    expect(result.nodes[0]).toEqual({
      type: 'assign',
      variable: 'played',
      expression: 'true',
      persistent: true,
    });
  });

  it('$ persistent.var = 数字', () => {
    const result = parse('$ persistent.count = 5');
    expect(result.nodes[0]).toMatchObject({
      type: 'assign',
      variable: 'count',
      expression: '5',
      persistent: true,
    });
  });

  it('普通变量赋值不带 persistent 标志', () => {
    const result = parse('$ trust = 10');
    expect(result.nodes[0]).toMatchObject({
      type: 'assign',
      variable: 'trust',
      expression: '10',
    });
    expect((result.nodes[0] as any).persistent).toBeUndefined();
  });
});

describe('parse — NVL 指令', () => {
  it('@nvl on 指令', () => {
    const result = parse('@nvl on');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'nvl', args: ['on'] });
  });

  it('@nvl off 指令', () => {
    const result = parse('@nvl off');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'nvl', args: ['off'] });
  });

  it('@nvl clear 指令', () => {
    const result = parse('@nvl clear');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'nvl', args: ['clear'] });
  });
});

describe('parse — 图片覆盖层指令', () => {
  it('@show id 指令', () => {
    const result = parse('@show illustration');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'show', args: ['illustration'] });
  });

  it('@show id position 指令', () => {
    const result = parse('@show illustration center');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'show', args: ['illustration', 'center'] });
  });

  it('@hide id 指令', () => {
    const result = parse('@hide illustration');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'hide', args: ['illustration'] });
  });
});

describe('parse — 窗口控制指令', () => {
  it('@window show 指令', () => {
    const result = parse('@window show');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'window', args: ['show'] });
  });

  it('@window hide 指令', () => {
    const result = parse('@window hide');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'window', args: ['hide'] });
  });
});

describe('parse — 成就指令', () => {
  it('@achievement id 指令', () => {
    const result = parse('@achievement first_meet');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'achievement', args: ['first_meet'] });
  });
});

describe('parse — CG 指令', () => {
  it('@cg id 指令', () => {
    const result = parse('@cg cg_rain');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'cg', args: ['cg_rain'] });
  });
});

describe('parse — 成就与 CG 定义', () => {
  it('@define achievement 带名称和描述', () => {
    const result = parse('@define achievement first_meet 初次相遇 在雨夜邂逅了那位少女');
    expect(result.achievements.first_meet).toEqual({
      name: '初次相遇',
      description: '在雨夜邂逅了那位少女',
    });
  });

  it('@define achievement 带 hidden 标志', () => {
    const result = parse('@define achievement all_endings 万花筒 解锁全部结局 hidden');
    expect(result.achievements.all_endings).toEqual({
      name: '万花筒',
      description: '解锁全部结局',
      hidden: true,
    });
  });

  it('@define achievement 不带 hidden 时 hidden 为 undefined', () => {
    const result = parse('@define achievement first_meet 初次相遇 描述文字');
    expect(result.achievements.first_meet.hidden).toBeUndefined();
  });

  it('@define achievement 只带名称', () => {
    const result = parse('@define achievement quick_one 快速成就');
    expect(result.achievements.quick_one).toEqual({
      name: '快速成就',
      description: '',
    });
  });

  it('@define cg 定义', () => {
    const result = parse('@define cg cg_rain 雨夜来客');
    expect(result.cgs.cg_rain).toBe('雨夜来客');
  });

  it('@define 不生成 nodes', () => {
    const result = parse('@define achievement a 名 描述\n@define cg b 名称');
    expect(result.nodes).toHaveLength(0);
  });
});

// ===== Phase 10+: While 循环 / 输入 / 粒子 / 侧边头像 / 物品栏 / 限时选项 / 变换 / 视频 / 天气 =====

describe('parse — While 循环', () => {
  it('while/endwhile 生成 while 节点', () => {
    const result = parse('while i < 3\n凛: 台词\nendwhile');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].type).toBe('while');
    if (result.nodes[0].type === 'while') {
      expect(result.nodes[0].condition).toBe('i < 3');
      expect(result.nodes[0].body).toHaveLength(1);
      expect(result.nodes[0].body[0].type).toBe('dialogue');
    }
  });

  it('while 循环体包含多条语句', () => {
    const result = parse([
      'while count > 0',
      '$ count = count - 1',
      '凛: 继续',
      'endwhile',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'while') {
      expect(result.nodes[0].body).toHaveLength(2);
      expect(result.nodes[0].body[0].type).toBe('assign');
      expect(result.nodes[0].body[1].type).toBe('dialogue');
    }
  });

  it('while 循环体支持嵌套 if', () => {
    const result = parse([
      'while true',
      'if x > 5',
      '凛: 停止',
      'endif',
      'endwhile',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'while') {
      expect(result.nodes[0].body).toHaveLength(1);
      expect(result.nodes[0].body[0].type).toBe('if');
    }
  });

  it('while 嵌套 while', () => {
    const result = parse([
      'while a > 0',
      'while b > 0',
      '$ b = b - 1',
      'endwhile',
      '$ a = a - 1',
      'endwhile',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'while') {
      expect(result.nodes[0].body).toHaveLength(2);
      expect(result.nodes[0].body[0].type).toBe('while');
      expect(result.nodes[0].body[1].type).toBe('assign');
    }
  });

  it('while 循环体支持选项节点', () => {
    const result = parse([
      'while true',
      '- 继续 -> cont',
      '- 停止 -> stop',
      'endwhile',
    ].join('\n'));
    expect(result.nodes).toHaveLength(1);
    if (result.nodes[0].type === 'while') {
      expect(result.nodes[0].body).toHaveLength(1);
      expect(result.nodes[0].body[0].type).toBe('choice');
    }
  });
});

describe('parse — 文本输入 @input', () => {
  it('@input var "prompt" 生成 input 节点', () => {
    const result = parse('@input name "你叫什么名字？"');
    expect(result.nodes[0]).toEqual({
      type: 'input',
      variable: 'name',
      prompt: '你叫什么名字？',
      defaultValue: undefined,
    });
  });

  it('@input var "prompt" "default" 带默认值', () => {
    const result = parse('@input name "你叫什么名字？" "路人"');
    expect(result.nodes[0]).toEqual({
      type: 'input',
      variable: 'name',
      prompt: '你叫什么名字？',
      defaultValue: '路人',
    });
  });

  it('@input persistent.var 生成持久化 input 节点', () => {
    const result = parse('@input persistent.name "你叫什么名字？" "路人"');
    expect(result.nodes[0]).toEqual({
      type: 'input',
      variable: 'name',
      prompt: '你叫什么名字？',
      defaultValue: '路人',
      persistent: true,
    });
  });

  it('普通 @input 不带 persistent 标志', () => {
    const result = parse('@input name "提示"');
    expect((result.nodes[0] as any).persistent).toBeUndefined();
  });
});

describe('parse — 粒子效果 @particle', () => {
  it('@particle rain 指令', () => {
    const result = parse('@particle rain');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'particle', args: ['rain'] });
  });

  it('@particle snow 指令', () => {
    const result = parse('@particle snow');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'particle', args: ['snow'] });
  });

  it('@particle sakura 指令', () => {
    const result = parse('@particle sakura');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'particle', args: ['sakura'] });
  });

  it('@particle firefly 指令', () => {
    const result = parse('@particle firefly');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'particle', args: ['firefly'] });
  });

  it('@particle off 指令', () => {
    const result = parse('@particle off');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'particle', args: ['off'] });
  });
});

describe('parse — 侧边头像 @sideimage', () => {
  it('@sideimage char_id 指令', () => {
    const result = parse('@sideimage girl');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'sideimage', args: ['girl'] });
  });

  it('@sideimage off 指令', () => {
    const result = parse('@sideimage off');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'sideimage', args: ['off'] });
  });
});

describe('parse — 物品栏 @inventory', () => {
  it('@inventory add item 指令', () => {
    const result = parse('@inventory add key');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'inventory', args: ['add', 'key'] });
  });

  it('@inventory add item count 指令', () => {
    const result = parse('@inventory add potion 3');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'inventory', args: ['add', 'potion', '3'] });
  });

  it('@inventory remove item 指令', () => {
    const result = parse('@inventory remove key');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'inventory', args: ['remove', 'key'] });
  });

  it('@inventory remove item count 指令', () => {
    const result = parse('@inventory remove potion 2');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'inventory', args: ['remove', 'potion', '2'] });
  });
});

describe('parse — 限时选项 @timedchoice', () => {
  it('@timedchoice seconds 指令', () => {
    const result = parse('@timedchoice 5');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'timedchoice', args: ['5'] });
  });

  it('@timedchoice 带小数秒', () => {
    const result = parse('@timedchoice 3.5');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'timedchoice', args: ['3.5'] });
  });
});

describe('parse — 角色变换 @transform', () => {
  it('@transform scale 指令', () => {
    const result = parse('@transform girl scale 1.5');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'transform', args: ['girl', 'scale', '1.5'] });
  });

  it('@transform alpha 指令', () => {
    const result = parse('@transform girl alpha 0.5');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'transform', args: ['girl', 'alpha', '0.5'] });
  });

  it('@transform x 指令', () => {
    const result = parse('@transform girl x 100');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'transform', args: ['girl', 'x', '100'] });
  });

  it('@transform y 指令', () => {
    const result = parse('@transform girl y -50');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'transform', args: ['girl', 'y', '-50'] });
  });

  it('@transform rotate 指令', () => {
    const result = parse('@transform girl rotate 45');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'transform', args: ['girl', 'rotate', '45'] });
  });
});

describe('parse — 视频 @video', () => {
  it('@video id 指令', () => {
    const result = parse('@video intro');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'video', args: ['intro'] });
  });
});

describe('parse — 天气 @weather', () => {
  it('@weather rain 指令', () => {
    const result = parse('@weather rain');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'weather', args: ['rain'] });
  });

  it('@weather snow 指令', () => {
    const result = parse('@weather snow');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'weather', args: ['snow'] });
  });

  it('@weather clear 指令', () => {
    const result = parse('@weather clear');
    expect(result.nodes[0]).toMatchObject({ type: 'command', kind: 'weather', args: ['clear'] });
  });
});

describe('parse — 游戏元数据 @meta', () => {
  it('无 @meta 时 metadata 为 undefined', () => {
    const result = parse('@title 测试\n角色: 台词');
    expect(result.metadata).toBeUndefined();
  });

  it('解析 author 和 version', () => {
    const result = parse('@meta author 张三\n@meta version 1.2.3');
    expect(result.metadata?.author).toBe('张三');
    expect(result.metadata?.version).toBe('1.2.3');
  });

  it('解析 description（可含空格）', () => {
    const result = parse('@meta description 这是一个描述文本');
    expect(result.metadata?.description).toBe('这是一个描述文本');
  });

  it('解析 language 和 year', () => {
    const result = parse('@meta language zh-CN\n@meta year 2026');
    expect(result.metadata?.language).toBe('zh-CN');
    expect(result.metadata?.year).toBe('2026');
  });

  it('解析 tags（逗号分隔）', () => {
    const result = parse('@meta tags 恋爱,悬疑,校园');
    expect(result.metadata?.tags).toEqual(['恋爱', '悬疑', '校园']);
  });

  it('解析 tags（中文逗号分隔）', () => {
    const result = parse('@meta tags 恋爱，悬疑，校园');
    expect(result.metadata?.tags).toEqual(['恋爱', '悬疑', '校园']);
  });

  it('解析 cover', () => {
    const result = parse('@meta cover cafe_night');
    expect(result.metadata?.cover).toBe('cafe_night');
  });

  it('多个 @meta 指令合并', () => {
    const result = parse('@meta author 作者\n@meta version 2.0\n@meta description 描述\n@meta tags A,B');
    expect(result.metadata).toEqual({
      author: '作者',
      version: '2.0',
      description: '描述',
      tags: ['A', 'B'],
    });
  });

  it('@meta 不生成节点', () => {
    const result = parse('@meta author 张三\n角色: 台词');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].type).toBe('dialogue');
  });
});
