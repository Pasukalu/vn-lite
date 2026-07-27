import type { Script, ScriptNode, ChoiceOption, CommandKind } from '@vn-lite/shared';

/**
 * 脚本格式（极简文本 DSL）：
 *
 *   @title 标题              设置作品标题
 *   @bg <id>                 设置背景（id 由资源系统映射到图片）
 *   @bgm <id>                播放 BGM
 *   @char <id> <表情> <位置>  显示/更新立绘（位置: left|center|right）
 *   @clear [char|bg|all]     清除舞台
 *   @ending                  标记结局（当前台词作为结局文本）
 *   #<label>                 定义跳转锚点
 *   -> <label>               无条件跳转
 *   - <选项文本> -> <label>   选项（连续多行合并为一个选项组）
 *   角色名: 台词              带说话人的台词
 *   纯文本行                  无说话人的台词
 *   // 注释                   单行注释
 *   空行                      忽略
 */
export function parse(source: string): Script {
  const lines = source.split(/\r?\n/);
  const nodes: ScriptNode[] = [];
  let title = 'Untitled';

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '' || line.startsWith('//')) continue;

    // 指令
    if (line.startsWith('@')) {
      const [cmd, ...args] = line.slice(1).split(/\s+/);
      if (cmd === 'title') {
        title = args.join(' ') || 'Untitled';
        continue;
      }
      nodes.push({ type: 'command', kind: cmd as CommandKind, args, raw: line });
      continue;
    }

    // label
    if (line.startsWith('#')) {
      nodes.push({ type: 'label', name: line.slice(1).trim() });
      continue;
    }

    // 无条件跳转
    if (line.startsWith('->')) {
      nodes.push({ type: 'jump', target: line.slice(2).trim() });
      continue;
    }

    // 选项：- 文本 -> label
    const choiceMatch = line.match(/^-\s*(.+?)\s*->\s*(\S+)\s*$/);
    if (choiceMatch) {
      const opt: ChoiceOption = { text: choiceMatch[1], target: choiceMatch[2] };
      const last = nodes[nodes.length - 1];
      if (last && last.type === 'choice') {
        last.options.push(opt);
      } else {
        nodes.push({ type: 'choice', options: [opt] });
      }
      continue;
    }

    // 带说话人的台词：角色名: 台词（冒号前为短标识符）
    const speakerMatch = line.match(/^([^\s:：]{1,12})\s*[:：]\s*(.+)$/);
    if (speakerMatch) {
      nodes.push({ type: 'dialogue', speaker: speakerMatch[1], text: speakerMatch[2] });
      continue;
    }

    // 纯台词
    nodes.push({ type: 'dialogue', text: line });
  }

  // 建立 label → index 映射
  const labels: Record<string, number> = {};
  nodes.forEach((n, i) => {
    if (n.type === 'label') labels[n.name] = i;
  });

  return { title, nodes, labels };
}
