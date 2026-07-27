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
