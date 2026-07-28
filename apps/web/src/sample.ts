// 示例脚本：雨夜便利店（完整版 — 展示全部功能）
// 涵盖：角色定义、成就/CG 定义、变量与持久化变量、条件分支、while 循环、
// 文本插值、富文本格式、场景过渡、屏幕特效、音效系统、子程序调用、
// 条件选项、多结局、NVL 旁白模式、图片覆盖层、窗口控制、
// 文本输入、粒子天气、侧边头像、物品栏、限时选项、角色变换、内置函数。
export const SAMPLE_SCRIPT = `@title 雨夜便利店
@meta author VN Lite
@meta version 1.0.0
@meta description 一个雨夜，便利店的灯光温暖了两个陌生人的相遇。
@meta language zh-CN
@meta year 2026
@meta tags 恋爱,日常,雨夜

// ===== 角色定义 =====
@define character girl 少女 #ec5b8e
@define character boy 少年 #3b82f6
@define character teacher 店长 #c9a96e

// ===== 成就定义 =====
@define achievement first_meet 初次相遇 在雨夜邂逅了那位少女
@define achievement true_end 真心相通 解锁了温暖结局
@define achievement collector 收集达人 获得了所有物品
@define achievement gambler 命运赌徒 猜中了随机数字
@define achievement all_endings 万花筒 解锁全部三个结局 hidden

// ===== CG 定义 =====
@define cg cg_rain 雨夜来客
@define cg cg_starry 星空之下
@define cg cg_cocoa 孤独的热可可

// ===== 初始化变量 =====
$ trust = 0
$ met_before = false
$ ending_count = 0
$ items_collected = 0
// 持久化变量：记录玩家是否曾经通关过
$ persistent.played_before = false

// ===== 序章 =====
@scene cafe_night :fade 1.0
@bgm rain_loops
@particle rain

// 使用 NVL 模式呈现开场旁白
@nvl on
夜已经下了三个小时的雨。
便利店只剩下我一个人，和冰柜单调的嗡嗡声。
风铃突然响了——她推门进来的时候，浑身湿透。
@nvl off

// 玩家输入名字
@input player_name "你叫什么名字？" "路人甲"

@sfx door
@char girl sad center :dissolve 0.5

// 标记 CG 解锁
@cg cg_rain

// 首次相遇触发成就
if persistent.played_before == false
@achievement first_meet
endif

少女: ……
她站在门口，水从发梢滴落，在地板上汇成一小滩。

// 限时选项：5秒内做出反应
@timedchoice 5
- 你还好吗？需要毛巾吗？ -> ask_ok
- 假装没看见，继续看手机 -> ignore

// ===== 分支：关心 =====
#ask_ok
$ trust = trust + 10
// 添加物品到物品栏
@inventory add 毛巾 1
$ items_collected = items_collected + 1
少女: ……谢谢，{player_name}。
她接过毛巾，轻轻擦着头发。
少女: 我只是没带伞，不是什么大事。
-> common_chat

// ===== 分支：无视 =====
#ignore
$ trust = trust - 5
她站在门口犹豫了一瞬，最终还是走向角落的座位。
冰柜的嗡嗡声似乎更响了。
-> common_chat

// ===== 共通对话 =====
#common_chat
@bg cafe_night :dissolve 0.8
@sideimage girl
@inventory add 热可可 1
$ items_collected = items_collected + 1

窗外的雨越下越大，便利店的灯光显得格外温暖。
她坐在角落，捧着一杯热可可。

if trust > 5
少女: 其实……我以前好像来过这家店。
少女: 那时候也有人递给我一条毛巾。
$ met_before = true
elif trust > 0
少女: 你人真好，{player_name}。这个年代不多了。
else
少女: ……算了，跟你没什么好说的。
endif

@sideimage off

// ===== 条件选项：trust 足够高才显示 =====
- 聊聊天气 -> talk_weather
- 问问她的故事 -> ask_story if trust > 0
- 沉默就好 -> silent

#talk_weather
少女: 雨啊……从小就喜欢下雨天。
少女: 下雨的时候，{color=#a89ad9}全世界都安静了{/color}。
$ trust = trust + 5
-> after_chat

#ask_story
少女: 我的故事？
@pause 1.5
少女: 没什么好说的。每个人都有不想提起的过去。
if met_before
少女: 但既然你问了……{b}也许我们真的见过{/b}。
endif
$ trust = trust + 10
-> after_chat

#silent
雨声填满了沉默。
@pause 2.0
-> after_chat

// ===== 分支汇合 =====
#after_chat
@sfx bell
@flash

突然，便利店停电了。
@scene dark_room :fade 1.5
@pause 1.0
@shake

// 隐藏对话框，纯氛围演出
@window hide
@pause 2.0
@window show

@char girl sad center

// 角色变换：少女微微缩小，表现不安
@transform girl scale 0.9
@transform girl alpha 0.7

黑暗中，只有雨声和她的呼吸声。
少女: ……别怕。

// 恢复角色状态
@transform girl scale 1.0
@transform girl alpha 1.0

// ===== 迷你游戏：猜数字（while 循环 + 内置函数）=====
店长: 哎呀，停电了。来，趁还没来电，玩个游戏吧。
店长: 我心里想了一个 1 到 3 的数字，猜对就送你一把伞。
$ answer = random(1, 3)
$ guesses = 0

// while 循环：倒计时等待
$ countdown = 3
while countdown > 0
店长: {countdown}...
$ countdown = countdown - 1
endwhile
店长: 开始！

#guess_start
if guesses >= 3
-> guess_fail
endif
$ guesses = guesses + 1
店长: 这是第 {guesses} 次机会，你觉得是几？

- 1 -> guess_1
- 2 -> guess_2
- 3 -> guess_3

#guess_1
if answer == 1
店长: 哈哈，猜对了！运气真好。
$ trust = trust + 5
@achievement gambler
@inventory add 雨伞 1
$ items_collected = items_collected + 1
-> guess_done
else
店长: 不对哦。
-> guess_start
endif

#guess_2
if answer == 2
店长: 哈哈，猜对了！运气真好。
$ trust = trust + 5
@achievement gambler
@inventory add 雨伞 1
$ items_collected = items_collected + 1
-> guess_done
else
店长: 不对哦。
-> guess_start
endif

#guess_3
if answer == 3
店长: 哈哈，猜对了！运气真好。
$ trust = trust + 5
@achievement gambler
@inventory add 雨伞 1
$ items_collected = items_collected + 1
-> guess_done
else
店长: 不对哦。
-> guess_start
endif

#guess_fail
店长: 哎呀，三次都没猜对。答案是 {answer}。
没关系，伞还是送你吧。
@inventory add 雨伞 1
$ items_collected = items_collected + 1

#guess_done
店长: 好了好了，来电了。
@particle off

if items_collected >= 3
@achievement collector
endif

if trust >= 15
// ===== 好感度高的结局 =====
-> ending_good
elif trust > 0
// ===== 好感度中等的结局 =====
-> ending_normal
else
// ===== 好感度低的结局 =====
-> ending_bad
endif

// ===== 子程序：结局前奏 =====
#ending_prelude
@stop bgm
@pause 1.0
@return

// ===== 结局A：温暖 =====
#ending_good
@call ending_prelude
@bgm calm_piano
@scene starry :dissolve 2.0
@particle sakura

// 标记 CG 解锁
@cg cg_starry

她笑了笑，在黑暗中握住了我的手。
少女: 谢谢你，{player_name}，今晚……{i}不冷了{/i}。

来电了。便利店的灯重新亮起。
窗外不知什么时候，雨停了。
@particle firefly

// NVL 模式呈现结尾旁白
@nvl on
这是一个关于雨夜的故事。
关于两个陌生人，如何在暴风雨中找到彼此。
@nvl clear
有些相遇，注定不是偶然。
@nvl off

@history off
$ ending_count = ending_count + 1
$ persistent.played_before = true
@achievement true_end
@history on

@ending

// ===== 结局B：平淡 =====
#ending_normal
@call ending_prelude
@bgm sad_strings
@scene cafe_night :fade 1.5
@particle rain

来电了。灯光重新亮起。
她站起来，把空杯子扔进垃圾桶。

少女: 雨小了，我该走了。
少女: ……谢谢你的毛巾，{player_name}。

门上的风铃又响了两声。
她推门走进雨里，{size=14}很快就看不见了{/size}。

@cg cg_cocoa

$ ending_count = ending_count + 1
$ persistent.played_before = true

@ending

// ===== 结局C：遗憾 =====
#ending_bad
@call ending_prelude
@bgm tense_drum
@scene dark_room :fade 2.0
@particle rain

黑暗持续了很久。
@pause 2.0

当灯光终于亮起时，角落的座位已经空了。
桌上只留下一杯没喝完的热可可。

@shake

雨声盖过了冰柜的嗡嗡声。
{s}谁都没再说话。{/s}

@cg cg_cocoa

$ ending_count = ending_count + 1
$ persistent.played_before = true

// 如果解锁了所有结局，触发隐藏成就
if ending_count >= 3
@achievement all_endings
endif

@ending
`;
