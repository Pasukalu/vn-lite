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
    expect(scene.characters[0]).toEqual({ id: 'girl', expression: 'smile', position: 'center' });
    expect(scene.dialogue).toEqual({ speaker: '凛', text: '欢迎光临。' });
  });

  it('@char 更新已存在角色的表情和位置', () => {
    const engine = makeEngine('@char girl smile center\n凛: 第一次。\n@char girl sad left\n凛: 第二次。');
    engine.advance();
    const scene = engine.advance();
    expect(scene.characters).toHaveLength(1);
    expect(scene.characters[0]).toEqual({ id: 'girl', expression: 'sad', position: 'left' });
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
