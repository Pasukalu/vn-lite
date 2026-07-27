// 示例脚本：雨夜便利店（含两个结局）
// 这是 Phase 1 的验收脚本，验证解析器 + 状态机 + 分支跳转 + 结局
export const SAMPLE_SCRIPT = `@title 雨夜便利店

@bg cafe_night
@bgm rain_loops

她推门进来的时候，雨已经下了三个小时。
玻璃门上的风铃响了两声，又归于沉寂。
- 你还好吗？ -> ask_ok
- 假装没看见 -> ignore

#ask_ok
@char girl smile center
女孩: 我没事，就是没带伞。
她把湿透的外套搭在椅背上，水滴在地板上汇成一小滩。
-> ending_a

#ignore
@char girl sad center
女孩: ……
她站在门口犹豫了一瞬，最终还是走向角落的座位。
-> ending_b

#ending_a
她笑了笑，接过我递过去的毛巾。
窗外的雨不知什么时候停了，便利店的灯亮得刚刚好。
@ending

#ending_b
雨声盖过了便利店的音乐，谁都没再说话。
只剩冰柜的嗡嗡声，陪着我们各自沉默。
@ending
`;
