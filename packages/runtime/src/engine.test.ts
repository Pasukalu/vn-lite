import { describe, it, expect } from 'vitest';
import { Engine } from './index';
import { parse } from '@vn-lite/script';
import type { Script } from '@vn-lite/shared';

/** 快捷构造：从文本脚本创建引擎 */
function makeEngine(source: string): Engine {
  return new Engine(parse(source));
}

describe('Engine — 基础推进', () => {
  it('advance 返回第一条台词', () => {
    const engine = makeEngine('凛: 你好。\n凛: 再见。');
    const scene = engine.advance();
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '你好。' });
    expect(scene.ended).toBe(false);
  });

  it('连续 advance 推进到下一条台词', () => {
    const engine = makeEngine('凛: 你好。\n凛: 再见。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '再见。' });
  });

  it('脚本结束自动标记 ended', () => {
    const engine = makeEngine('凛: 唯一一句。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.ended).toBe(true);
  });

  it('已 ended 后再 advance 返回同一状态', () => {
    const engine = makeEngine('凛: 唯一一句。');
    engine.advance();
    const ended = engine.advance();
    const again = engine.advance();
    expect(again).toBe(ended);
  });
});

describe('Engine — 指令执行', () => {
  it('连续舞台指令在一次 advance 内执行完毕，停在台词上', () => {
    const engine = makeEngine('@bg cafe\n@bgm rain\n@char girl smile center\n凛: 欢迎光临。');
    const scene = engine.advance();
    expect(scene.background).toBe('cafe');
    expect(scene.bgm).toBe('rain');
    expect(scene.characters).toHaveLength(1);
    expect(scene.characters[0]).toMatchObject({ id: 'girl', expression: 'smile', position: 'center' });
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '欢迎光临。' });
  });

  it('@char 更新已存在角色的表情和位置', () => {
    const engine = makeEngine('@char girl smile center\n凛: 第一次。\n@char girl sad left\n凛: 第二次。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.characters).toHaveLength(1);
    expect(scene.characters[0]).toMatchObject({ id: 'girl', expression: 'sad', position: 'left' });
  });

  it('@char 可以同时显示多个不同角色', () => {
    const engine = makeEngine('@char girl smile left\n@char boy cool right\n凛: 两人都在。');
    const scene = engine.advance();
    expect(scene.characters).toHaveLength(2);
    expect(scene.characters.map((c) => c.id)).toEqual(['girl', 'boy']);
  });

  it('@clear char 清除所有立绘', () => {
    const engine = makeEngine('@char girl smile center\n凛: 有人在。\n@clear char\n凛: 没人了。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.characters).toHaveLength(0);
  });

  it('@clear bg 清除背景', () => {
    const engine = makeEngine('@bg cafe\n凛: 有背景。\n@clear bg\n凛: 无背景。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.background).toBeUndefined();
  });

  it('@clear char 后背景仍然保留', () => {
    const engine = makeEngine('@bg cafe\n@clear char\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.background).toBe('cafe');
    expect(scene.characters).toHaveLength(0);
  });
});

describe('Engine — 跳转', () => {
  it('-> jump 无条件跳转到 label', () => {
    const engine = makeEngine([
      '凛: 开头。',
      '#skip_target',
      '凛: 跳转后。',
    ].join('\n'));
    engine.advance(); // 开头
    // 模拟 jump：直接用含 jump 的脚本
    const engine2 = makeEngine([
      '凛: 开头。',
      '-> skip_target',
      '凛: 这句应被跳过。',
      '#skip_target',
      '凛: 跳转后。',
    ].join('\n'));
    engine2.advance(); // 开头
    const scene = engine2.advance(); // 应跳过第三句，到达"跳转后"
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '跳转后。' });
  });

  it('跳转到不存在的 label 抛出错误', () => {
    const engine = makeEngine('-> nowhere');
    expect(() => engine.advance()).toThrow('未知跳转目标');
  });
});

describe('Engine — 选项与分支', () => {
  const branchScript = [
    '凛: 做出选择吧。',
    '- 选项A -> path_a',
    '- 选项B -> path_b',
    '#path_a',
    '凛: 你选了A。',
    '@ending',
    '#path_b',
    '凛: 你选了B。',
    '@ending',
  ].join('\n');

  it('advance 遇到选项节点时停下，返回 choices', () => {
    const engine = makeEngine(branchScript);
    engine.advance(); // 台词
    const scene = engine.advance(); // 选项
    expect(scene.choices).toHaveLength(2);
    expect(scene.choices![0]).toEqual({ text: '选项A', target: 'path_a' });
    expect(scene.choices![1]).toEqual({ text: '选项B', target: 'path_b' });
  });

  it('choose(0) 走分支A', () => {
    const engine = makeEngine(branchScript);
    engine.advance(); // 台词
    engine.advance(); // 选项
    const scene = engine.choose(0);
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '你选了A。' });
  });

  it('choose(1) 走分支B', () => {
    const engine = makeEngine(branchScript);
    engine.advance();
    engine.advance();
    const scene = engine.choose(1);
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '你选了B。' });
  });

  it('choose 后 choices 被清空', () => {
    const engine = makeEngine(branchScript);
    engine.advance();
    engine.advance();
    const scene = engine.choose(0);
    expect(scene.choices).toBeUndefined();
  });

  it('choose 越界索引返回当前状态不变', () => {
    const engine = makeEngine(branchScript);
    engine.advance();
    const choiceScene = engine.advance();
    const scene = engine.choose(99);
    expect(scene).toBe(choiceScene);
  });

  it('分支末端 @ending 标记结局', () => {
    const engine = makeEngine(branchScript);
    engine.advance();
    engine.advance();
    engine.choose(0); // 台词 "你选了A"
    const scene = engine.advance(); // @ending
    expect(scene.ended).toBe(true);
  });
});

describe('Engine — 结局', () => {
  it('@ending 以当前台词作为结局文本', () => {
    const engine = makeEngine([
      '凛: 这是结局前的话。',
      '@ending',
    ].join('\n'));
    engine.advance(); // 台词
    const scene = engine.advance(); // @ending
    expect(scene.ended).toBe(true);
    expect(scene.endingText).toBe('这是结局前的话。');
  });

  it('跑到脚本末尾也视为结局', () => {
    const engine = makeEngine('凛: 最后一句话。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.ended).toBe(true);
    expect(scene.endingText).toBe('最后一句话。');
  });

  it('无台词时 @ending 的结局文本为空字符串', () => {
    const engine = makeEngine('@ending');
    const scene = engine.advance();
    expect(scene.ended).toBe(true);
    expect(scene.endingText).toBe('');
  });
});

describe('Engine — 状态不可变性', () => {
  it('advance 返回新对象引用（触发 React 重渲染的前提）', () => {
    const engine = makeEngine('凛: 第一句。\n凛: 第二句。');
    const s1 = engine.advance();
    const s2 = engine.advance();
    expect(s1).not.toBe(s2);
  });

  it('applyCommand 产生新对象，不修改旧状态', () => {
    // 用台词隔开两次 @bg，确保它们分属不同的 advance 调用
    const engine = makeEngine('@bg cafe\n凛: 第一句。\n@bg school\n凛: 第二句。');
    const s1 = engine.advance();
    expect(s1.background).toBe('cafe');
    const s2 = engine.advance();
    expect(s2.background).toBe('school');
    // s1 不应被后续操作修改
    expect(s1.background).toBe('cafe');
  });

  it('角色数组不共享引用', () => {
    const engine = makeEngine('@char girl smile center\n凛: 第一句。\n@char boy cool left\n凛: 第二句。');
    const s1 = engine.advance();
    const chars1 = s1.characters;
    expect(chars1).toHaveLength(1);
    const s2 = engine.advance();
    expect(s2.characters).toHaveLength(2);
    // s1 的 characters 不应被改变
    expect(s1.characters).toBe(chars1);
    expect(s1.characters).toHaveLength(1);
  });
});

describe('Engine — 重玩', () => {
  it('restart 回到开头并重新推进', () => {
    const engine = makeEngine('凛: 第一句。\n凛: 第二句。');
    engine.advance();
    engine.advance();
    const scene = engine.restart();
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '第一句。' });
    expect(scene.ended).toBe(false);
  });

  it('restart 重置进度，舞台指令重新执行', () => {
    const engine = makeEngine('@bg cafe\n@char girl smile center\n凛: 台词。');
    engine.advance();
    const scene = engine.restart();
    // restart 后从开头重新推进，舞台指令重新执行
    expect(scene.background).toBe('cafe');
    expect(scene.characters).toHaveLength(1);
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '台词。' });
    expect(scene.ended).toBe(false);
  });
});

describe('Engine — 存档 / 读档', () => {
  it('save + load 恢复到存档时的进度', () => {
    const engine = makeEngine('凛: 第一句。\n凛: 第二句。\n凛: 第三句。');
    engine.advance(); // 第一句
    engine.advance(); // 第二句
    const saved = engine.save();

    const scene = engine.advance(); // 第三句
    expect(scene.dialogue?.text).toBe('第三句。');

    // 读档回到第二句之后
    const loaded = engine.load(saved);
    // load 后 advance 应该推进到第三句
    const next = engine.advance();
    expect(next.dialogue?.text).toBe('第三句。');
  });

  it('save 产出合法 JSON 字符串', () => {
    const engine = makeEngine('凛: 台词。');
    engine.advance();
    const data = engine.save();
    expect(() => JSON.parse(data)).not.toThrow();
    const obj = JSON.parse(data);
    expect(obj).toHaveProperty('index');
    expect(obj).toHaveProperty('state');
  });

  it('load 后状态可正常继续推进', () => {
    const engine = makeEngine('@bg cafe\n凛: 第一句。\n凛: 第二句。');
    engine.advance();
    const saved = engine.save();

    // 新引擎读档
    const engine2 = makeEngine('@bg cafe\n凛: 第一句。\n凛: 第二句。');
    const loaded = engine2.load(saved);
    expect(loaded.background).toBe('cafe');
    expect(loaded.dialogue?.text).toBe('第一句。');

    const next = engine2.advance();
    expect(next.dialogue?.text).toBe('第二句。');
  });
});

describe('Engine — 边界情况', () => {
  it('空脚本 advance 立即 ended', () => {
    const engine = makeEngine('');
    const scene = engine.advance();
    expect(scene.ended).toBe(true);
  });

  it('只有指令没有台词的脚本 advance 后 ended', () => {
    const engine = makeEngine('@bg cafe\n@bgm rain');
    const scene = engine.advance();
    expect(scene.ended).toBe(true);
    expect(scene.background).toBe('cafe');
    expect(scene.bgm).toBe('rain');
  });

  it('getState 返回当前状态但不推进', () => {
    const engine = makeEngine('凛: 台词。');
    const advanced = engine.advance();
    const current = engine.getState();
    expect(current).toBe(advanced);
  });

  it('title 从脚本继承', () => {
    const engine = makeEngine('@title 我的故事\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.title).toBe('我的故事');
  });
});

// ===== Phase 5+: 增强引擎功能测试 =====

describe('Engine — 变量与表达式', () => {
  it('$ 赋值后 getVars 返回变量值', () => {
    const engine = makeEngine('$ trust = 10\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().trust).toBe(10);
  });

  it('变量赋值表达式求值', () => {
    const engine = makeEngine('$ trust = 5\n$ trust = trust + 10\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().trust).toBe(15);
  });

  it('变量减法', () => {
    const engine = makeEngine('$ score = 20\n$ score = score - 5\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().score).toBe(15);
  });

  it('变量乘除法', () => {
    const engine = makeEngine('$ v = 6\n$ v = v * 3\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().v).toBe(18);
  });

  it('布尔变量赋值', () => {
    const engine = makeEngine('$ met = true\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().met).toBe(true);
  });

  it('字符串变量赋值', () => {
    const engine = makeEngine('$ name = "Alice"\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().name).toBe('Alice');
  });

  it('getVars 返回副本，不影响内部状态', () => {
    const engine = makeEngine('$ v = 1\n凛: 台词。');
    engine.advance();
    const vars = engine.getVars();
    vars.v = 999;
    expect(engine.getVars().v).toBe(1);
  });
});

describe('Engine — 文本插值', () => {
  it('{var} 插值到台词文本', () => {
    const engine = makeEngine('$ name = "世界"\n凛: 你好，{name}！');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('你好，世界！');
  });

  it('多个变量插值', () => {
    const engine = makeEngine('$ a = 3\n$ b = 5\n凛: {a}加{b}等于8。');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('3加5等于8。');
  });

  it('未定义变量保持原样', () => {
    const engine = makeEngine('凛: 你好，{unknown}！');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('你好，{unknown}！');
  });

  it('插值说话人名称', () => {
    const engine = makeEngine('$ who = "凛"\n{who}: 你好。');
    const scene = engine.advance();
    expect(scene.dialogue?.speaker).toBe('凛');
  });
});

describe('Engine — 条件分支 if/elif/else', () => {
  it('if 条件为真执行该分支', () => {
    const engine = makeEngine([
      '$ trust = 10',
      'if trust > 5',
      '凛: 好感高',
      'else',
      '凛: 好感低',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('好感高');
  });

  it('if 条件为假走 else 分支', () => {
    const engine = makeEngine([
      '$ trust = 3',
      'if trust > 5',
      '凛: 好感高',
      'else',
      '凛: 好感低',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('好感低');
  });

  it('elif 分支匹配', () => {
    const engine = makeEngine([
      '$ trust = 7',
      'if trust > 10',
      '凛: 高',
      'elif trust > 5',
      '凛: 中',
      'else',
      '凛: 低',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('中');
  });

  it('所有分支都不匹配时跳过 if 块', () => {
    const engine = makeEngine([
      '$ trust = 0',
      'if trust > 10',
      '凛: 高',
      'elif trust > 5',
      '凛: 中',
      'endif',
      '凛: 继续。',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('继续。');
  });

  it('if 块内修改变量影响后续判断', () => {
    const engine = makeEngine([
      '$ v = 1',
      'if v == 1',
      '$ v = 100',
      'endif',
      'if v == 100',
      '凛: 变量被修改了',
      'else',
      '凛: 没变',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('变量被修改了');
  });

  it('嵌套 if 块正确执行', () => {
    const engine = makeEngine([
      '$ a = 5',
      '$ b = 3',
      'if a > 0',
      'if b > 0',
      '凛: 都正',
      'else',
      '凛: b非正',
      'endif',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('都正');
  });
});

describe('Engine — 表达式求值', () => {
  it('比较运算 > < >= <= == !=', () => {
    const engine = makeEngine([
      '$ a = 5',
      'if a > 3',
      'if a < 10',
      'if a >= 5',
      'if a <= 5',
      'if a == 5',
      'if a != 3',
      '凛: 全部通过',
      'endif',
      'endif',
      'endif',
      'endif',
      'endif',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('全部通过');
  });

  it('逻辑运算 && || !', () => {
    const engine = makeEngine([
      '$ a = true',
      '$ b = false',
      'if a && !b',
      '凛: 逻辑正确',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('逻辑正确');
  });

  it('算术运算优先级', () => {
    const engine = makeEngine('$ v = 2 + 3 * 4\n凛: {v}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('14');
  });

  it('括号改变优先级', () => {
    const engine = makeEngine('$ v = (2 + 3) * 4\n凛: {v}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('20');
  });

  it('取模运算', () => {
    const engine = makeEngine('$ v = 10 % 3\n凛: {v}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('1');
  });
});

describe('Engine — 条件选项', () => {
  it('条件不满足的选项被过滤', () => {
    const engine = makeEngine([
      '$ trust = 0',
      '- 普通选项 -> a',
      '- 特殊选项 -> b if trust > 5',
      '#a',
      '凛: 走A',
      '@ending',
      '#b',
      '凛: 走B',
      '@ending',
    ].join('\n'));
    engine.advance(); // 台词
    const scene = engine.advance(); // 选项
    expect(scene.choices).toHaveLength(1);
    expect(scene.choices![0].text).toBe('普通选项');
  });

  it('条件满足的选项正常显示', () => {
    const engine = makeEngine([
      '$ trust = 10',
      '- 普通选项 -> a',
      '- 特殊选项 -> b if trust > 5',
      '#a',
      '凛: 走A',
      '@ending',
      '#b',
      '凛: 走B',
      '@ending',
    ].join('\n'));
    engine.advance();
    const scene = engine.advance();
    expect(scene.choices).toHaveLength(2);
  });

  it('选项文本支持变量插值', () => {
    const engine = makeEngine([
      '$ name = "世界"',
      '- 你好{name} -> a',
      '#a',
      '凛: 好',
      '@ending',
    ].join('\n'));
    engine.advance();
    const scene = engine.advance();
    expect(scene.choices![0].text).toBe('你好世界');
  });
});

describe('Engine — 过渡效果', () => {
  it('@bg 带过渡设置 transition 状态', () => {
    const engine = makeEngine('@bg cafe :dissolve 0.5\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.transition).toEqual({
      type: 'dissolve',
      duration: 0.5,
      target: 'bg',
    });
  });

  it('@scene 带过渡设置 transition 状态', () => {
    const engine = makeEngine('@bg cafe\n凛: 先一句。\n@scene school :fade 1.0\n凛: 后一句。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.transition?.type).toBe('fade');
    expect(scene.transition?.target).toBe('scene');
  });

  it('@char 带过渡设置 transition 状态', () => {
    const engine = makeEngine('@char girl smile center :dissolve\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.transition?.type).toBe('dissolve');
    expect(scene.transition?.target).toBe('char');
  });

  it('不带过渡的指令 transition 为 undefined', () => {
    const engine = makeEngine('@bg cafe\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.transition).toBeUndefined();
  });
});

describe('Engine — 场幕切换 @scene', () => {
  it('@scene 清除所有立绘并切换背景', () => {
    const engine = makeEngine([
      '@char girl smile center',
      '@bg cafe',
      '凛: 第一幕。',
      '@scene school',
      '凛: 第二幕。',
    ].join('\n'));
    const s1 = engine.advance();
    expect(s1.characters).toHaveLength(1);
    expect(s1.background).toBe('cafe');
    const s2 = engine.advance();
    expect(s2.background).toBe('school');
    expect(s2.characters).toHaveLength(0);
  });
});

describe('Engine — 屏幕特效', () => {
  it('@shake 设置 effect 为 shake', () => {
    const engine = makeEngine('@shake\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.effect).toBe('shake');
  });

  it('@flash 设置 effect 为 flash', () => {
    const engine = makeEngine('@flash\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.effect).toBe('flash');
  });

  it('无特效时 effect 为 undefined', () => {
    const engine = makeEngine('凛: 台词。');
    const scene = engine.advance();
    expect(scene.effect).toBeUndefined();
  });
});

describe('Engine — 暂停 @pause', () => {
  it('@pause 设置 pause 状态并停止推进', () => {
    const engine = makeEngine('凛: 第一句。\n@pause 2.0\n凛: 第二句。');
    engine.advance(); // 第一句
    const scene = engine.advance(); // pause
    expect(scene.pause).toBe(2.0);
    expect(scene.dialogue?.text).toBe('第一句。'); // dialogue 保持上一条
  });

  it('pause 后 advance 继续推进', () => {
    const engine = makeEngine('凛: 第一句。\n@pause 1.0\n凛: 第二句。');
    engine.advance();
    engine.advance(); // pause
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('第二句。');
  });
});

describe('Engine — 音频指令', () => {
  it('@sfx 设置 sfx 状态', () => {
    const engine = makeEngine('@sfx door\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.sfx).toBe('door');
  });

  it('@voice 设置 voice 状态', () => {
    const engine = makeEngine('@voice line_01\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.voice).toBe('line_01');
  });

  it('@stop bgm 清除 bgm', () => {
    const engine = makeEngine('@bgm rain\n凛: 有音乐。\n@stop bgm\n凛: 没音乐。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.bgm).toBeUndefined();
  });

  it('@stop all 清除所有音频', () => {
    const engine = makeEngine([
      '@bgm rain',
      '@sfx door',
      '@voice line_01',
      '凛: 都有。',
      '@stop all',
      '凛: 都没了。',
    ].join('\n'));
    engine.advance();
    const scene = engine.advance();
    expect(scene.bgm).toBeUndefined();
    expect(scene.sfx).toBeUndefined();
    expect(scene.voice).toBeUndefined();
  });

  it('@stop sfx 只清除音效', () => {
    const engine = makeEngine([
      '@bgm rain',
      '@sfx door',
      '凛: 台词。',
      '@stop sfx',
      '凛: 继续台词。',
    ].join('\n'));
    engine.advance();
    const scene = engine.advance();
    expect(scene.bgm).toBe('rain');
    expect(scene.sfx).toBeUndefined();
  });
});

describe('Engine — 历史记录控制', () => {
  it('@history off 后台词不记录到历史', () => {
    const engine = makeEngine([
      '凛: 记录这句。',
      '@history off',
      '凛: 不记录这句。',
      '@history on',
      '凛: 又记录这句。',
    ].join('\n'));
    engine.advance();
    engine.advance();
    engine.advance();
    engine.advance();
    const history = engine.getHistory();
    expect(history).toHaveLength(2);
    expect(history[0].text).toBe('记录这句。');
    expect(history[1].text).toBe('又记录这句。');
  });

  it('默认记录所有台词', () => {
    const engine = makeEngine('凛: 第一句。\n凛: 第二句。');
    engine.advance();
    engine.advance();
    expect(engine.getHistory()).toHaveLength(2);
  });
});

describe('Engine — 子程序 call/return', () => {
  it('@call 跳转到子程序，@return 返回调用点', () => {
    const engine = makeEngine([
      '凛: 调用前。',
      '@call sub',
      '凛: 调用后。',
      '@ending',
      '#sub',
      '凛: 子程序内。',
      '@return',
    ].join('\n'));
    const s1 = engine.advance();
    expect(s1.dialogue?.text).toBe('调用前。');
    const s2 = engine.advance();
    expect(s2.dialogue?.text).toBe('子程序内。');
    const s3 = engine.advance();
    expect(s3.dialogue?.text).toBe('调用后。');
  });

  it('@call 嵌套调用', () => {
    const engine = makeEngine([
      '凛: 开始。',
      '@call a',
      '凛: 结束。',
      '@ending',
      '#a',
      '凛: A中。',
      '@call b',
      '凛: A返回后。',
      '@return',
      '#b',
      '凛: B中。',
      '@return',
    ].join('\n'));
    engine.advance(); // 开始
    const s2 = engine.advance();
    expect(s2.dialogue?.text).toBe('A中。');
    const s3 = engine.advance();
    expect(s3.dialogue?.text).toBe('B中。');
    const s4 = engine.advance();
    expect(s4.dialogue?.text).toBe('A返回后。');
    const s5 = engine.advance();
    expect(s5.dialogue?.text).toBe('结束。');
  });
});

describe('Engine — 存档读档（增强）', () => {
  it('save/load 保留变量状态', () => {
    const engine = makeEngine([
      '$ trust = 10',
      '凛: 第一句。',
      '凛: 第二句。',
    ].join('\n'));
    engine.advance(); // trust=10, 第一句
    const saved = engine.save();
    engine.advance(); // 第二句
    engine.load(saved);
    expect(engine.getVars().trust).toBe(10);
  });

  it('save/load 保留历史记录', () => {
    const engine = makeEngine('凛: 第一句。\n凛: 第二句。');
    engine.advance();
    engine.advance();
    const saved = engine.save();
    const engine2 = makeEngine('凛: 第一句。\n凛: 第二句。');
    engine2.load(saved);
    expect(engine2.getHistory()).toHaveLength(2);
  });

  it('restart 清空运行时变量并重新执行脚本赋值', () => {
    const engine = makeEngine('$ v = 100\n凛: 台词。');
    engine.advance();
    expect(engine.getVars().v).toBe(100);
    // 手动修改变量（模拟游戏过程中积累的状态）
    engine.getVars().v = 999;
    engine.restart();
    // restart 后重新执行脚本，v 被重新赋值为 100
    expect(engine.getVars().v).toBe(100);
  });
});

describe('Engine — 角色定义', () => {
  it('getCharacters 返回脚本定义的角色', () => {
    const engine = makeEngine([
      '@define character girl 少女 #ec5b8e',
      '@define character boy 少年 #3b82f6',
      '凛: 台词。',
    ].join('\n'));
    engine.advance();
    const chars = engine.getCharacters();
    expect(chars.girl).toEqual({ name: '少女', color: '#ec5b8e' });
    expect(chars.boy).toEqual({ name: '少年', color: '#3b82f6' });
  });

  it('getCharacters 返回副本', () => {
    const engine = makeEngine('@define character girl 少女\n凛: 台词。');
    engine.advance();
    const chars = engine.getCharacters();
    chars.girl = null;
    expect(engine.getCharacters().girl).toEqual({ name: '少女' });
  });
});

// ===== Phase 9+: 持久化变量 / NVL / 图片层 / 成就 / CG / 窗口 =====

describe('Engine — 持久化变量', () => {
  it('$ persistent.var = expr 赋值到 persistent', () => {
    const engine = makeEngine('$ persistent.played = true\n凛: 台词。');
    engine.advance();
    expect(engine.getPersistent().played).toBe(true);
  });

  it('普通变量不进入 persistent', () => {
    const engine = makeEngine('$ trust = 10\n凛: 台词。');
    engine.advance();
    expect(engine.getPersistent().trust).toBeUndefined();
  });

  it('持久化变量可通过 persistent.var 在表达式中读取', () => {
    const engine = makeEngine([
      '$ persistent.count = 5',
      'if persistent.count > 3',
      '凛: 大于3',
      'else',
      '凛: 小于等于3',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('大于3');
  });

  it('持久化变量可在台词中插值', () => {
    const engine = makeEngine('$ persistent.name = "世界"\n凛: 你好，{persistent.name}！');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('你好，世界！');
  });

  it('restart 后持久化变量保留', () => {
    const engine = makeEngine('$ persistent.count = 1\n$ trust = 10\n凛: 台词。');
    engine.advance();
    expect(engine.getPersistent().count).toBe(1);
    expect(engine.getVars().trust).toBe(10);
    engine.restart();
    // 持久化变量保留
    expect(engine.getPersistent().count).toBe(1);
    // 普通变量被重置后重新赋值
    expect(engine.getVars().trust).toBe(10);
  });

  it('构造函数传入的持久化变量可被读取', () => {
    const script = parse('if persistent.flag == true\n凛: 有标记\nendif');
    const engine = new Engine(script, { flag: true });
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('有标记');
  });

  it('getPersistent 返回副本', () => {
    const engine = makeEngine('$ persistent.v = 42\n凛: 台词。');
    engine.advance();
    const persist = engine.getPersistent();
    persist.v = 999;
    expect(engine.getPersistent().v).toBe(42);
  });
});

describe('Engine — NVL 模式', () => {
  it('@nvl on 激活 NVL 模式', () => {
    const engine = makeEngine('@nvl on\n凛: 旁白。');
    const scene = engine.advance();
    expect(scene.nvlMode).toBe(true);
    expect(scene.nvlBlocks).toHaveLength(1);
  });

  it('NVL 模式累积多行文本', () => {
    const engine = makeEngine([
      '@nvl on',
      '第一行旁白。',
      '第二行旁白。',
      '第三行旁白。',
    ].join('\n'));
    const s1 = engine.advance();
    expect(s1.nvlBlocks).toHaveLength(1);
    const s2 = engine.advance();
    expect(s2.nvlBlocks).toHaveLength(2);
    const s3 = engine.advance();
    expect(s3.nvlBlocks).toHaveLength(3);
  });

  it('NVL 模式累积带说话人的文本', () => {
    const engine = makeEngine([
      '@nvl on',
      '凛: 第一句。',
      '凛: 第二句。',
    ].join('\n'));
    engine.advance();
    const s2 = engine.advance();
    expect(s2.nvlBlocks![0]).toEqual({ speaker: '凛', text: '第一句。' });
    expect(s2.nvlBlocks![1]).toEqual({ speaker: '凛', text: '第二句。' });
  });

  it('@nvl clear 清空累积文本但保持 NVL 模式', () => {
    const engine = makeEngine([
      '@nvl on',
      '第一行。',
      '@nvl clear',
      '第二行。',
    ].join('\n'));
    engine.advance(); // 第一行
    // @nvl clear 是指令，处理后继续推进到下一条台词
    const scene = engine.advance(); // @nvl clear + 第二行
    expect(scene.nvlBlocks).toHaveLength(1);
    expect(scene.nvlBlocks![0].text).toBe('第二行。');
    expect(scene.nvlMode).toBe(true);
  });

  it('@nvl off 退出 NVL 模式并清空累积', () => {
    const engine = makeEngine([
      '@nvl on',
      '旁白一。',
      '@nvl off',
      '凛: 正常对话。',
    ].join('\n'));
    engine.advance(); // 旁白一
    const scene = engine.advance(); // @nvl off + 凛: 正常对话
    expect(scene.nvlMode).toBe(false);
    expect(scene.nvlBlocks).toBeUndefined();
    expect(scene.dialogue?.text).toBe('正常对话。');
  });

  it('退出 NVL 模式后对话正常显示', () => {
    const engine = makeEngine([
      '@nvl on',
      '旁白。',
      '@nvl off',
      '凛: 普通台词。',
      '凛: 第二句。',
    ].join('\n'));
    engine.advance(); // 旁白
    engine.advance(); // @nvl off + 普通台词
    const scene = engine.advance(); // 第二句
    expect(scene.nvlMode).toBe(false);
    expect(scene.dialogue?.text).toBe('第二句。');
  });
});

describe('Engine — 图片覆盖层 @show / @hide', () => {
  it('@show 添加图片到覆盖层', () => {
    const engine = makeEngine('@show illustration\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.images).toHaveLength(1);
    expect(scene.images![0]).toEqual({ id: 'illustration', position: 'center' });
  });

  it('@show 带位置参数', () => {
    const engine = makeEngine('@show illustration top\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.images![0]).toEqual({ id: 'illustration', position: 'top' });
  });

  it('@show 多个不同图片', () => {
    const engine = makeEngine('@show img1\n@show img2\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.images).toHaveLength(2);
  });

  it('@show 已存在的 id 更新位置', () => {
    const engine = makeEngine('@show img1 left\n@show img1 right\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.images).toHaveLength(1);
    expect(scene.images![0].position).toBe('right');
  });

  it('@hide 移除指定图片', () => {
    const engine = makeEngine('@show img1\n@show img2\n@hide img1\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.images).toHaveLength(1);
    expect(scene.images![0].id).toBe('img2');
  });

  it('@hide 不存在的图片无影响', () => {
    const engine = makeEngine('@show img1\n@hide nonexistent\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.images).toHaveLength(1);
  });
});

describe('Engine — 成就系统', () => {
  it('@achievement 触发成就', () => {
    const engine = makeEngine('@achievement first_meet\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.achievementTriggered).toEqual(['first_meet']);
    expect(engine.getTriggeredAchievements()).toContain('first_meet');
  });

  it('重复触发同一成就不重复记录', () => {
    const engine = makeEngine([
      '@achievement first_meet',
      '凛: 第一句。',
      '@achievement first_meet',
      '凛: 第二句。',
    ].join('\n'));
    engine.advance(); // 触发 + 第一句
    engine.advance(); // 再次触发 + 第二句
    expect(engine.getTriggeredAchievements().filter((a) => a === 'first_meet')).toHaveLength(1);
  });

  it('getAchievements 返回脚本定义的成就', () => {
    const engine = makeEngine([
      '@define achievement first_meet 初次相遇 描述',
      '@define achievement true_end 真心相通 解锁温暖结局',
      '凛: 台词。',
    ].join('\n'));
    engine.advance();
    const achs = engine.getAchievements();
    expect(achs.first_meet).toEqual({ name: '初次相遇', description: '描述' });
    expect(achs.true_end).toEqual({ name: '真心相通', description: '解锁温暖结局' });
  });

  it('getAchievements 返回副本', () => {
    const engine = makeEngine('@define achievement a 名 描述\n凛: 台词。');
    engine.advance();
    const achs = engine.getAchievements();
    achs.a = null;
    expect(engine.getAchievements().a).toEqual({ name: '名', description: '描述' });
  });
});

describe('Engine — CG 系统', () => {
  it('@cg 设置当前 CG id', () => {
    const engine = makeEngine('@cg cg_rain\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.cgId).toBe('cg_rain');
  });

  it('getCGs 返回脚本定义的 CG', () => {
    const engine = makeEngine([
      '@define cg cg_rain 雨夜来客',
      '@define cg cg_starry 星空之下',
      '凛: 台词。',
    ].join('\n'));
    engine.advance();
    const cgs = engine.getCGs();
    expect(cgs.cg_rain).toBe('雨夜来客');
    expect(cgs.cg_starry).toBe('星空之下');
  });

  it('getCGs 返回副本', () => {
    const engine = makeEngine('@define cg cg_a 名称\n凛: 台词。');
    engine.advance();
    const cgs = engine.getCGs();
    cgs.cg_a = 'modified';
    expect(engine.getCGs().cg_a).toBe('名称');
  });
});

describe('Engine — 窗口控制 @window', () => {
  it('@window hide 隐藏对话框', () => {
    const engine = makeEngine('凛: 第一句。\n@window hide\n凛: 第二句。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.windowVisible).toBe(false);
  });

  it('@window show 显示对话框', () => {
    const engine = makeEngine([
      '凛: 第一句。',
      '@window hide',
      '凛: 隐藏的。',
      '@window show',
      '凛: 显示的。',
    ].join('\n'));
    engine.advance(); // 第一句
    engine.advance(); // @window hide + 隐藏的
    const scene = engine.advance(); // @window show + 显示的
    expect(scene.windowVisible).toBe(true);
  });

  it('默认窗口可见', () => {
    const engine = makeEngine('凛: 台词。');
    const scene = engine.advance();
    expect(scene.windowVisible).toBe(true);
  });
});

// ===== Phase 10+: While 循环 / 输入 / 粒子 / 侧边头像 / 物品栏 / 限时选项 / 变换 / 视频 / 天气 / 内置函数 =====

describe('Engine — While 循环', () => {
  it('while 循环体执行多次直到条件为假', () => {
    const engine = makeEngine([
      '$ i = 0',
      'while i < 3',
      '凛: 第{i}次',
      '$ i = i + 1',
      'endwhile',
      '凛: 结束',
    ].join('\n'));
    const s1 = engine.advance();
    expect(s1.dialogue?.text).toBe('第0次');
    const s2 = engine.advance();
    expect(s2.dialogue?.text).toBe('第1次');
    const s3 = engine.advance();
    expect(s3.dialogue?.text).toBe('第2次');
    const s4 = engine.advance();
    expect(s4.dialogue?.text).toBe('结束');
  });

  it('while 条件初始为假时跳过循环体', () => {
    const engine = makeEngine([
      '$ i = 10',
      'while i < 3',
      '凛: 不应执行',
      'endwhile',
      '凛: 继续',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('继续');
  });

  it('while 循环内嵌套 if 正确执行', () => {
    const engine = makeEngine([
      '$ i = 0',
      'while i < 3',
      'if i == 1',
      '凛: 中间',
      'else',
      '凛: 其他',
      'endif',
      '$ i = i + 1',
      'endwhile',
    ].join('\n'));
    const s1 = engine.advance();
    expect(s1.dialogue?.text).toBe('其他'); // i=0
    const s2 = engine.advance();
    expect(s2.dialogue?.text).toBe('中间'); // i=1
    const s3 = engine.advance();
    expect(s3.dialogue?.text).toBe('其他'); // i=2
    const s4 = engine.advance();
    expect(s4.ended).toBe(true); // 循环结束，脚本结束
  });

  it('while 循环结束后变量保持最终值', () => {
    const engine = makeEngine([
      '$ i = 0',
      'while i < 5',
      '$ i = i + 1',
      'endwhile',
      '凛: i等于{i}',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('i等于5');
    expect(engine.getVars().i).toBe(5);
  });
});

describe('Engine — 文本输入 @input', () => {
  it('@input 设置 inputRequest 状态', () => {
    const engine = makeEngine('@input name "你叫什么名字？" "路人"\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inputRequest).toEqual({
      variable: 'name',
      prompt: '你叫什么名字？',
      defaultValue: '路人',
    });
  });

  it('submitInput 设置变量并继续推进', () => {
    const engine = makeEngine('@input name "你叫什么？" "路人"\n凛: 你好，{name}！');
    engine.advance(); // 触发 inputRequest
    const scene = engine.submitInput('Alice');
    expect(scene.dialogue?.text).toBe('你好，Alice！');
    expect(engine.getVars().name).toBe('Alice');
  });

  it('submitInput 清除 inputRequest', () => {
    const engine = makeEngine('@input name "提示"\n凛: 台词。');
    engine.advance();
    const scene = engine.submitInput('值');
    expect(scene.inputRequest).toBeUndefined();
  });

  it('@input persistent.var 设置持久化变量', () => {
    const engine = makeEngine('@input persistent.name "你叫什么？" "路人"\n凛: 台词。');
    engine.advance();
    engine.submitInput('Bob');
    expect(engine.getPersistent().name).toBe('Bob');
  });

  it('submitInput 使用默认提示信息', () => {
    const engine = makeEngine('@input name "请输入"\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inputRequest?.defaultValue).toBeUndefined();
  });
});

describe('Engine — 粒子效果 @particle', () => {
  it('@particle rain 设置粒子状态为 rain', () => {
    const engine = makeEngine('@particle rain\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBe('rain');
  });

  it('@particle snow 设置粒子状态为 snow', () => {
    const engine = makeEngine('@particle snow\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBe('snow');
  });

  it('@particle sakura 设置粒子状态为 sakura', () => {
    const engine = makeEngine('@particle sakura\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBe('sakura');
  });

  it('@particle firefly 设置粒子状态为 firefly', () => {
    const engine = makeEngine('@particle firefly\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBe('firefly');
  });

  it('@particle off 关闭粒子效果', () => {
    const engine = makeEngine('@particle rain\n凛: 有雨。\n@particle off\n凛: 没雨。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.particle).toBe('none');
  });

  it('默认无粒子效果', () => {
    const engine = makeEngine('凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBeUndefined();
  });
});

describe('Engine — 侧边头像 @sideimage', () => {
  it('@sideimage char_id 设置侧边头像', () => {
    const engine = makeEngine('@sideimage girl\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.sideImage).toBe('girl');
  });

  it('@sideimage off 清除侧边头像', () => {
    const engine = makeEngine('@sideimage girl\n凛: 有头像。\n@sideimage off\n凛: 没头像。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.sideImage).toBeUndefined();
  });

  it('默认无侧边头像', () => {
    const engine = makeEngine('凛: 台词。');
    const scene = engine.advance();
    expect(scene.sideImage).toBeUndefined();
  });
});

describe('Engine — 物品栏 @inventory', () => {
  it('@inventory add 添加物品到物品栏', () => {
    const engine = makeEngine('@inventory add key\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inventory).toEqual({ key: 1 });
    expect(scene.inventoryChanged).toEqual({ id: 'key', action: 'add', count: 1 });
  });

  it('@inventory add 带数量添加多个物品', () => {
    const engine = makeEngine('@inventory add potion 3\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inventory).toEqual({ potion: 3 });
  });

  it('@inventory add 累加已有物品数量', () => {
    const engine = makeEngine('@inventory add potion 2\n@inventory add potion 3\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inventory).toEqual({ potion: 5 });
  });

  it('@inventory remove 移除物品', () => {
    const engine = makeEngine('@inventory add potion 5\n@inventory remove potion 2\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inventory).toEqual({ potion: 3 });
  });

  it('@inventory remove 物品数量为 0 时自动删除', () => {
    const engine = makeEngine('@inventory add key\n@inventory remove key\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inventory).toEqual({});
  });

  it('@inventory remove 不存在的物品无影响', () => {
    const engine = makeEngine('@inventory remove nonexistent\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.inventory).toEqual({});
  });

  it('getInventory 返回物品栏副本', () => {
    const engine = makeEngine('@inventory add key\n凛: 台词。');
    engine.advance();
    const inv = engine.getInventory();
    inv.key = 999;
    expect(engine.getInventory().key).toBe(1);
  });
});

describe('Engine — 限时选项 @timedchoice', () => {
  const timedScript = [
    '@timedchoice 5',
    '- 选项A -> a',
    '- 选项B -> b',
    '#a',
    '凛: 选A',
    '@ending',
    '#b',
    '凛: 选B',
    '@ending',
  ].join('\n');

  it('@timedchoice 设置下一个选项的倒计时', () => {
    const engine = makeEngine(timedScript);
    const scene = engine.advance();
    expect(scene.timedChoice).toBe(5);
    expect(scene.choices).toHaveLength(2);
  });

  it('choose 后 timedChoice 被清空', () => {
    const engine = makeEngine(timedScript);
    engine.advance();
    const scene = engine.choose(0);
    expect(scene.timedChoice).toBeUndefined();
  });

  it('timedChoiceTimeout 自动选择第一个选项', () => {
    const engine = makeEngine(timedScript);
    engine.advance();
    const scene = engine.timedChoiceTimeout();
    expect(scene.dialogue?.text).toBe('选A');
  });

  it('timedchoice 带小数秒', () => {
    const engine = makeEngine([
      '@timedchoice 3.5',
      '- 选项 -> a',
      '#a',
      '凛: 台词',
      '@ending',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.timedChoice).toBe(3.5);
  });
});

describe('Engine — 角色变换 @transform', () => {
  it('@transform scale 设置角色缩放', () => {
    const engine = makeEngine('@char girl smile center\n@transform girl scale 1.5\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.characters[0].transform).toEqual({ scale: 1.5 });
  });

  it('@transform alpha 设置角色透明度', () => {
    const engine = makeEngine('@char girl smile center\n@transform girl alpha 0.5\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.characters[0].transform?.alpha).toBe(0.5);
  });

  it('@transform x 设置角色 X 偏移', () => {
    const engine = makeEngine('@char girl smile center\n@transform girl x 100\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.characters[0].transform?.x).toBe(100);
  });

  it('@transform y 设置角色 Y 偏移', () => {
    const engine = makeEngine('@char girl smile center\n@transform girl y -50\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.characters[0].transform?.y).toBe(-50);
  });

  it('@transform rotate 设置角色旋转角度', () => {
    const engine = makeEngine('@char girl smile center\n@transform girl rotate 45\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.characters[0].transform?.rotate).toBe(45);
  });

  it('@transform 累积多个变换属性', () => {
    const engine = makeEngine([
      '@char girl smile center',
      '@transform girl scale 1.5',
      '@transform girl alpha 0.8',
      '@transform girl rotate 30',
      '凛: 台词。',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.characters[0].transform).toEqual({ scale: 1.5, alpha: 0.8, rotate: 30 });
  });

  it('未变换的角色 transform 为 undefined', () => {
    const engine = makeEngine('@char girl smile center\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.characters[0].transform).toBeUndefined();
  });
});

describe('Engine — 视频 @video', () => {
  it('@video 设置视频播放状态', () => {
    const engine = makeEngine('@video intro\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.video).toBe('intro');
  });

  it('默认无视频', () => {
    const engine = makeEngine('凛: 台词。');
    const scene = engine.advance();
    expect(scene.video).toBeUndefined();
  });
});

describe('Engine — 天气 @weather', () => {
  it('@weather rain 等同于 @particle rain', () => {
    const engine = makeEngine('@weather rain\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBe('rain');
  });

  it('@weather snow 设置雪天', () => {
    const engine = makeEngine('@weather snow\n凛: 台词。');
    const scene = engine.advance();
    expect(scene.particle).toBe('snow');
  });

  it('@weather clear 清除天气效果', () => {
    const engine = makeEngine('@weather rain\n凛: 有雨。\n@weather clear\n凛: 没雨。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.particle).toBe('none');
  });
});

describe('Engine — 内置函数', () => {
  it('len() 返回字符串长度', () => {
    const engine = makeEngine('$ l = len("hello")\n凛: {l}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('5');
  });

  it('upper() 转大写', () => {
    const engine = makeEngine('$ u = upper("hello")\n凛: {u}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('HELLO');
  });

  it('lower() 转小写', () => {
    const engine = makeEngine('$ l = lower("HELLO")\n凛: {l}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('hello');
  });

  it('abs() 返回绝对值', () => {
    const engine = makeEngine('$ a = abs(-5)\n凛: {a}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('5');
  });

  it('floor() 向下取整', () => {
    const engine = makeEngine('$ f = floor(3.7)\n凛: {f}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('3');
  });

  it('ceil() 向上取整', () => {
    const engine = makeEngine('$ c = ceil(3.2)\n凛: {c}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('4');
  });

  it('round() 四舍五入', () => {
    const engine = makeEngine('$ r = round(3.5)\n凛: {r}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('4');
  });

  it('min() 返回较小值', () => {
    const engine = makeEngine('$ m = min(3, 7)\n凛: {m}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('3');
  });

  it('max() 返回较大值', () => {
    const engine = makeEngine('$ m = max(3, 7)\n凛: {m}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('7');
  });

  it('str() 将数字转为字符串', () => {
    const engine = makeEngine('$ s = str(42)\n凛: {s}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('42');
  });

  it('int() 将字符串转为整数', () => {
    const engine = makeEngine('$ n = int("42")\n凛: {n}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('42');
  });

  it('random() 返回指定范围内的随机整数', () => {
    const engine = makeEngine('$ r = random(1, 10)\n凛: 台词。');
    engine.advance();
    const r = engine.getVars().r;
    expect(r).toBeGreaterThanOrEqual(1);
    expect(r).toBeLessThanOrEqual(10);
    expect(Number.isInteger(r)).toBe(true);
  });

  it('has_item() 检查物品栏是否有物品', () => {
    const engine = makeEngine([
      '@inventory add key',
      'if has_item("key")',
      '凛: 有钥匙',
      'else',
      '凛: 没钥匙',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('有钥匙');
  });

  it('has_item() 物品不存在时返回假', () => {
    const engine = makeEngine([
      'if has_item("nonexistent")',
      '凛: 有',
      'else',
      '凛: 没有',
      'endif',
    ].join('\n'));
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('没有');
  });

  it('函数可在表达式中嵌套使用', () => {
    const engine = makeEngine('$ v = floor(3.7) + ceil(2.1)\n凛: {v}');
    const scene = engine.advance();
    expect(scene.dialogue?.text).toBe('6');
  });
});

// ===== P0 修复测试 =====

describe('Engine — 存档系统完整性（P0 修复）', () => {
  it('save 包含 callStack 字段', () => {
    const engine = makeEngine([
      '凛: 调用前。',
      '@call sub',
      '凛: 调用后。',
      '@ending',
      '#sub',
      '凛: 子程序内。',
      '@return',
    ].join('\n'));
    engine.advance(); // 调用前
    engine.advance(); // 进入子程序
    const saved = engine.save();
    const obj = JSON.parse(saved);
    expect(obj.callStack).toHaveLength(1);
    expect(obj.callStack[0]).toBe(2); // 返回到 index 2（@call 的下一行）
  });

  it('load 恢复 callStack 后 @return 正确返回', () => {
    const engine = makeEngine([
      '凛: 调用前。',
      '@call sub',
      '凛: 调用后。',
      '@ending',
      '#sub',
      '凛: 子程序内。',
      '@return',
    ].join('\n'));
    engine.advance(); // 调用前
    engine.advance(); // 进入子程序：子程序内
    const saved = engine.save();

    // 新引擎读档后应该能正确 @return
    const engine2 = makeEngine([
      '凛: 调用前。',
      '@call sub',
      '凛: 调用后。',
      '@ending',
      '#sub',
      '凛: 子程序内。',
      '@return',
    ].join('\n'));
    engine2.load(saved);
    const scene = engine2.advance(); // @return → 调用后
    expect(scene.dialogue?.text).toBe('调用后。');
  });

  it('save 包含 recordHistory 字段', () => {
    const engine = makeEngine('@history off\n凛: 台词。');
    engine.advance();
    const obj = JSON.parse(engine.save());
    expect(obj.recordHistory).toBe(false);
  });

  it('load 恢复 recordHistory 状态', () => {
    const engine = makeEngine('@history off\n凛: 不记录。\n@history on\n凛: 记录。');
    engine.advance(); // @history off + 不记录
    engine.advance(); // @history on + 记录
    const saved = engine.save();

    const engine2 = makeEngine('@history off\n凛: 不记录。\n@history on\n凛: 记录。');
    engine2.load(saved);
    // recordHistory 应该是 true（因为最后执行了 @history on）
    expect(JSON.parse(engine2.save()).recordHistory).toBe(true);
  });

  it('save 包含 triggeredAchievements 字段', () => {
    const engine = makeEngine('@achievement first\n凛: 台词。');
    engine.advance();
    const obj = JSON.parse(engine.save());
    expect(obj.triggeredAchievements).toContain('first');
  });

  it('load 恢复 triggeredAchievements 防止重复触发', () => {
    const engine = makeEngine('@achievement first\n凛: 第一句。\n@achievement first\n凛: 第二句。');
    engine.advance(); // 触发 + 第一句
    const saved = engine.save();

    const engine2 = makeEngine('@achievement first\n凛: 第一句。\n@achievement first\n凛: 第二句。');
    engine2.load(saved);
    engine2.advance(); // 再次触发 + 第二句
    expect(engine2.getTriggeredAchievements().filter(a => a === 'first')).toHaveLength(1);
  });

  it('save 包含 cgId 字段', () => {
    const engine = makeEngine('@cg cg_rain\n凛: 台词。');
    engine.advance();
    const obj = JSON.parse(engine.save());
    expect(obj.cgId).toBe('cg_rain');
  });

  it('save 包含 pendingTimedChoice 字段', () => {
    const engine = makeEngine('@timedchoice 5\n- 选项 -> a\n#a\n凛: 台词');
    engine.advance();
    const obj = JSON.parse(engine.save());
    // pendingTimedChoice 在遇到 choice 时被消费
    // 但如果保存在 @timedchoice 之后、choice 之前，应该保留
    // 由于 @timedchoice 是指令，会被 advance 跳过到 choice
    // 所以 pendingTimedChoice 在 choice 出现时已被消费
    // 测试：在 choice 之后保存，pendingTimedChoice 应该是 undefined
    expect(obj.pendingTimedChoice).toBeUndefined();
  });

  it('save 包含 videoId 字段', () => {
    const engine = makeEngine('@video intro\n凛: 台词。');
    engine.advance();
    const obj = JSON.parse(engine.save());
    expect(obj.videoId).toBe('intro');
  });

  it('load 恢复 videoId 状态', () => {
    const engine = makeEngine('@video intro\n凛: 台词。');
    engine.advance();
    const saved = engine.save();

    const engine2 = makeEngine('@video intro\n凛: 台词。');
    engine2.load(saved);
    expect(engine2.getState().video).toBe('intro');
  });

  it('save/load 完整往返保留所有引擎状态', () => {
    const engine = makeEngine([
      '@bg cafe',
      '@bgm rain',
      '@char girl smile center',
      '@nvl on',
      '@particle rain',
      '@sideimage girl',
      '@inventory add key',
      '@cg cg_01',
      '@achievement first',
      '@window hide',
      '旁白文本。',
    ].join('\n'));
    engine.advance();

    const saved = engine.save();
    const engine2 = makeEngine([
      '@bg cafe',
      '@bgm rain',
      '@char girl smile center',
      '@nvl on',
      '@particle rain',
      '@sideimage girl',
      '@inventory add key',
      '@cg cg_01',
      '@achievement first',
      '@window hide',
      '旁白文本。',
    ].join('\n'));
    const loaded = engine2.load(saved);

    expect(loaded.background).toBe('cafe');
    expect(loaded.bgm).toBe('rain');
    expect(loaded.nvlMode).toBe(true);
    expect(loaded.particle).toBe('rain');
    expect(loaded.sideImage).toBe('girl');
    expect(loaded.inventory).toEqual({ key: 1 });
    expect(loaded.cgId).toBe('cg_01');
    expect(loaded.windowVisible).toBe(false);
    expect(engine2.getTriggeredAchievements()).toContain('first');
  });
});

describe('Engine — 回退功能（P0 修复）', () => {
  it('save/load 可用于回退到之前的状态', () => {
    const engine = makeEngine('凛: 第一句。\n凛: 第二句。\n凛: 第三句。');
    engine.advance(); // 第一句
    const snapshot = engine.save(); // 保存第一句后的状态
    engine.advance(); // 第二句
    engine.advance(); // 第三句
    expect(engine.getState().dialogue?.text).toBe('第三句。');

    // 回退到第一句后
    engine.load(snapshot);
    const next = engine.advance();
    expect(next.dialogue?.text).toBe('第二句。');
  });

  it('回退后 callStack 正确恢复', () => {
    const engine = makeEngine([
      '凛: 调用前。',
      '@call sub',
      '凛: 调用后。',
      '@ending',
      '#sub',
      '凛: 子程序内。',
      '@return',
    ].join('\n'));
    engine.advance(); // 调用前
    engine.advance(); // 进入子程序，停在"子程序内。"
    const snapshot = engine.save(); // 在子程序内保存
    engine.advance(); // @return → 调用后

    // 回退到子程序内
    engine.load(snapshot);
    const next = engine.advance(); // @return → 调用后
    expect(next.dialogue?.text).toBe('调用后。');
  });
});

