/**
 * 导出单 HTML：把脚本内嵌到一个独立、离线可播放的 HTML 文件中。
 *
 * 生成的 HTML 包含：
 * - 完整的播放器 CSS（Ren'Py 风格）
 * - 完整引擎 + 解析器逻辑（内联，无外部依赖）
 * - 脚本以 Base64URL 编码嵌入
 *
 * 用户下载后双击打开即可在浏览器中游玩，无需服务器。
 * 导出的 HTML 拥有与在线播放器完全一致的功能。
 */

import { encodeScript } from './publish';
import {
  escapeHTML,
  renderRichText,
  safeColor,
  safeEnum,
  safeFilename,
  safeNumber,
} from './export-security';
// Vite 插件在构建时将完整引擎打包为 IIFE 字符串
import standaloneEngine from 'virtual:vn-lite-standalone';

/**
 * 生成独立的 HTML 播放器字符串。
 * 使用完整引擎代码，支持所有功能（变量、条件、循环、输入等）。
 */
export function exportStandaloneHTML(script: string): string {
  const encoded = encodeScript(script);
  const title = extractTitle(script);
  const safeTitle = escapeHTML(title);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>${safeTitle} · VN Lite</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;width:100%;font-family:-apple-system,'PingFang SC','Noto Sans CJK SC','WenQuanYi Micro Hei',sans-serif;background:#18181f;color:#e8e6f0;overflow:hidden}
.loading{display:flex;align-items:center;justify-content:center;height:100%;color:#9b98b3;font-size:1rem}
.stage{position:relative;width:100vw;height:100vh;overflow:hidden;cursor:pointer;user-select:none}
.topbar{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;padding:.9rem 1.4rem;z-index:10;background:linear-gradient(180deg,rgba(0,0,0,.5),transparent)}
.topbar .title{font-size:.95rem;font-weight:600;color:rgba(255,255,255,.92)}
.actions{display:flex;gap:.5rem;align-items:center}
.actions button{background:rgba(168,154,217,.15);color:#e8e6f0;border:1px solid rgba(201,169,110,.3);border-radius:8px;padding:.35rem .8rem;font-size:.78rem;cursor:pointer;backdrop-filter:blur(8px);transition:all .15s}
.actions button:hover{background:rgba(168,154,217,.3);border-color:rgba(201,169,110,.6)}
.stat-info{font-size:.72rem;color:rgba(255,255,255,.5);font-family:monospace}
.characters{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;gap:2rem;padding-bottom:14rem;pointer-events:none}
.char{width:180px;height:360px;border-radius:14px;transition:opacity .3s,transform .3s;border:2px solid transparent}
.char.pos-left{transform:translateX(-120px)}
.char.pos-right{transform:translateX(120px)}
.char.entering{animation:charEnter .4s ease-out}
@keyframes charEnter{from{opacity:0;transform:translateY(20px) scale(.95)}to{opacity:1;transform:translateY(0) scale(1)}}
.choices{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.9rem;z-index:8}
.choice{min-width:340px;padding:.9rem 1.4rem;background:rgba(24,24,31,.8);color:#e8e6f0;border:1px solid rgba(201,169,110,.4);border-radius:10px;font-size:1rem;cursor:pointer;backdrop-filter:blur(10px);transition:all .15s}
.choice:hover{background:rgba(168,154,217,.25);border-color:rgba(201,169,110,.7);transform:scale(1.02)}
.dialogue-box{position:absolute;left:50%;bottom:2.5rem;transform:translateX(-50%);width:min(760px,90vw);min-height:140px;background:rgba(24,24,31,.88);border:1px solid rgba(201,169,110,.2);border-radius:14px;padding:1.4rem 1.8rem 2rem;backdrop-filter:blur(14px);z-index:9;box-shadow:0 8px 40px rgba(0,0,0,.4)}
.speaker{display:inline-block;background:linear-gradient(135deg,#a89ad9,#c9a96e);color:#fff;font-size:.82rem;font-weight:700;padding:.2rem .7rem;border-radius:6px;margin-bottom:.7rem}
.dialogue-text{font-size:1.08rem;line-height:1.8;color:rgba(255,255,255,.96)}
.dialogue-text b{font-weight:700;color:#c9a96e}
.dialogue-text i{font-style:italic;color:#a89ad9}
.prompt{position:absolute;right:1.2rem;bottom:.7rem;font-size:.72rem;color:rgba(255,255,255,.45);font-family:monospace;animation:blink 1.2s infinite}
@keyframes blink{0%,100%{opacity:.4}50%{opacity:1}}
.ending{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2rem;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);z-index:12}
.ending-label{font-size:1.4rem;letter-spacing:.4em;color:rgba(201,169,110,.85)}
.ending-text{font-size:1.05rem;line-height:1.8;color:rgba(255,255,255,.78);max-width:520px;text-align:center;padding:0 1.5rem}
.ending-playtime{font-size:.78rem;color:rgba(255,255,255,.4)}
.ending-btn{margin-top:.5rem;background:linear-gradient(135deg,#a89ad9,#c9a96e);color:#fff;border:none;border-radius:10px;padding:.7rem 1.8rem;font-size:.95rem;font-weight:600;cursor:pointer}
.nvl-box{position:absolute;left:50%;bottom:2.5rem;transform:translateX(-50%);width:min(800px,92vw);max-height:60vh;overflow-y:auto;background:rgba(24,24,31,.88);border:1px solid rgba(201,169,110,.2);border-radius:14px;padding:1.4rem 1.8rem;backdrop-filter:blur(14px);z-index:9}
.nvl-line{font-size:1.05rem;line-height:1.9;color:rgba(255,255,255,.92);margin-bottom:.5rem}
.nvl-speaker{color:#c9a96e;font-weight:600}
.input-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);z-index:15}
.input-dialog{background:rgba(24,24,31,.95);border:1px solid rgba(201,169,110,.3);border-radius:14px;padding:2rem;min-width:360px;max-width:90vw}
.input-dialog h3{color:#c9a96e;font-size:1rem;margin-bottom:1rem}
.input-dialog input{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(201,169,110,.3);border-radius:8px;padding:.6rem .8rem;color:#e8e6f0;font-size:1rem;margin-bottom:.8rem;outline:none}
.input-dialog input:focus{border-color:rgba(201,169,110,.6)}
.input-hint{font-size:.75rem;color:rgba(255,255,255,.4);margin-bottom:.8rem}
.input-buttons{display:flex;gap:.5rem;justify-content:flex-end}
.input-btn{padding:.5rem 1.2rem;border:none;border-radius:8px;font-size:.85rem;cursor:pointer}
.input-btn.primary{background:linear-gradient(135deg,#a89ad9,#c9a96e);color:#fff}
.input-btn.secondary{background:rgba(255,255,255,.1);color:#e8e6f0}
.inventory-bar{position:absolute;top:3.5rem;right:1rem;display:flex;flex-direction:column;gap:.4rem;z-index:7}
.inv-item{background:rgba(24,24,31,.8);border:1px solid rgba(201,169,110,.2);border-radius:6px;padding:.3rem .7rem;font-size:.78rem;color:#e8e6f0;backdrop-filter:blur(8px)}
.inv-count{color:#c9a96e;font-weight:600;margin-left:.3rem}
.timed-choice-label{position:absolute;top:50%;left:50%;transform:translate(-50%,-120px);color:#c9a96e;font-size:1rem;z-index:9}
.timed-choice-bar{position:absolute;top:50%;left:50%;transform:translateX(-50%);width:300px;height:4px;background:rgba(255,255,255,.1);border-radius:2px;z-index:9;overflow:hidden}
.timed-choice-fill{height:100%;background:linear-gradient(90deg,#c9a96e,#ec5b8e);transform-origin:left;animation:timedCountDown linear forwards}
@keyframes timedCountDown{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.particle-layer{position:absolute;inset:0;pointer-events:none;z-index:5}
.particle-rain{background:repeating-linear-gradient(100deg,transparent,transparent 8px,rgba(168,154,217,.15) 8px,rgba(168,154,217,.15) 9px);animation:rainDrop .3s linear infinite}
@keyframes rainDrop{from{background-position:0 0}to{background-position:0 20px}}
.particle-snow{background:radial-gradient(circle at 20% 30%,rgba(255,255,255,.6) 1px,transparent 2px),radial-gradient(circle at 70% 60%,rgba(255,255,255,.4) 1px,transparent 2px),radial-gradient(circle at 40% 80%,rgba(255,255,255,.5) 1px,transparent 2px);background-size:100px 100px;animation:snowFall 3s linear infinite}
@keyframes snowFall{from{background-position:0 0}to{background-position:0 100px}}
.particle-sakura{background:radial-gradient(circle at 30% 20%,rgba(255,183,197,.6) 2px,transparent 3px),radial-gradient(circle at 60% 70%,rgba(255,183,197,.5) 2px,transparent 3px);background-size:120px 120px;animation:sakuraFall 4s linear infinite}
@keyframes sakuraFall{from{background-position:0 0}to{background-position:30px 120px}}
.particle-firefly{background:radial-gradient(circle at 20% 40%,rgba(201,169,110,.6) 1px,transparent 2px),radial-gradient(circle at 80% 20%,rgba(201,169,110,.5) 1px,transparent 2px),radial-gradient(circle at 50% 80%,rgba(201,169,110,.4) 1px,transparent 2px);background-size:150px 150px;animation:fireflyFloat 3s ease-in-out infinite alternate}
@keyframes fireflyFloat{from{background-position:0 0;opacity:.5}to{background-position:20px -10px;opacity:1}}
.side-image{position:absolute;left:1rem;bottom:7rem;width:120px;height:240px;z-index:8;opacity:.9}
.image-overlays{position:absolute;inset:0;pointer-events:none;z-index:6}
.img-overlay{position:absolute}
.img-overlay.pos-center{left:50%;top:50%;transform:translate(-50%,-50%)}
.img-overlay.pos-left{left:10%;top:50%;transform:translateY(-50%)}
.img-overlay.pos-right{right:10%;top:50%;transform:translateY(-50%)}
.img-overlay.pos-top{left:50%;top:5%;transform:translateX(-50%)}
.img-overlay.pos-bottom{left:50%;bottom:5%;transform:translateX(-50%)}
.screen-shake{animation:screenShake .4s}
@keyframes screenShake{0%,100%{transform:translate(0)}25%{transform:translate(-5px,2px)}50%{transform:translate(5px,-2px)}75%{transform:translate(-3px,3px)}}
.screen-flash{position:absolute;inset:0;background:#fff;z-index:20;animation:flashOut .3s ease-out forwards}
@keyframes flashOut{from{opacity:.8}to{opacity:0}}
.transition-overlay{position:absolute;inset:0;z-index:15;pointer-events:none}
.transition-overlay.dissolve{background:#000;animation:dissolve .5s ease-out forwards}
@keyframes dissolve{from{opacity:1}to{opacity:0}}
.transition-overlay.fade{background:#000;animation:fade .5s ease-out forwards}
@keyframes fade{from{opacity:1}to{opacity:0}}
.transition-overlay.slideleft{background:#18181f;animation:slideleft .5s ease-out forwards}
@keyframes slideleft{from{transform:translateX(0)}to{transform:translateX(-100%)}}
.transition-overlay.slideright{background:#18181f;animation:slideright .5s ease-out forwards}
@keyframes slideright{from{transform:translateX(0)}to{transform:translateX(100%)}}
.achievement-popup{position:absolute;top:4rem;right:1.5rem;display:flex;align-items:center;gap:.8rem;background:rgba(24,24,31,.92);border:1px solid rgba(201,169,110,.4);border-radius:10px;padding:.8rem 1.2rem;z-index:14;backdrop-filter:blur(10px);animation:achSlide .4s ease-out}
@keyframes achSlide{from{transform:translateX(120%)}to{transform:translateX(0)}}
.ach-popup-icon{font-size:1.5rem}
.ach-popup-label{font-size:.7rem;color:rgba(255,255,255,.5)}
.ach-popup-name{font-size:.9rem;color:#c9a96e;font-weight:600}
@media(max-width:600px){.char{width:110px;height:220px}.characters{padding-bottom:11rem}.dialogue-box{width:92vw}.choice{min-width:280px}.nvl-box{width:94vw}}
</style>
</head>
<body>
<div id="root"><div class="loading">加载中…</div></div>
<script>
// ===== 完整引擎代码（构建时内联） =====
${standaloneEngine}
</script>
<script>
// ===== Base64URL 解码 =====
function decodeScript(e){var b=e.replace(/-/g,'+').replace(/_/g,'/');var p=b+'='.repeat((4-b.length%4)%4);var bi=atob(p);var bytes=new Uint8Array(bi.length);for(var i=0;i<bi.length;i++)bytes[i]=bi.charCodeAt(i);return new TextDecoder().decode(bytes)}
var SCRIPT_TEXT=decodeScript("${encoded}");

// ===== 使用完整引擎解析脚本 =====
var VNLite = globalThis.__VNLITE_BUNDLE__ || globalThis.VNLite;
var Engine = VNLite.Engine;
var parseScript = VNLite.parse;
var parsed = parseScript(SCRIPT_TEXT);
var engine = new Engine(parsed);
var scene = engine.advance();
var startTime = Date.now();
var steps = 0;
var effectTimer = null;

// ===== 背景素材 =====
var BG_STYLES={
  'cafe_night':'linear-gradient(180deg,#2a1f3d 0%,#4a2c5a 60%,#6b3a5a 100%)',
  'classroom':'linear-gradient(180deg,#f5e6c8 0%,#e8d094 50%,#c9a96e 100%)',
  'starry':'linear-gradient(180deg,#0a0e27 0%,#1a1f4e 40%,#2d3561 100%)',
  'cherry':'linear-gradient(180deg,#fce4ec 0%,#f8bbd0 40%,#e91e63 100%)',
  'ocean':'linear-gradient(180deg,#ff6b6b 0%,#feca57 40%,#48dbfb 100%)',
  'forest':'linear-gradient(180deg,#1a3a2e 0%,#2d5a3d 50%,#4a7c59 100%)',
  'hospital':'linear-gradient(180deg,#e8e8e8 0%,#d0d0d0 50%,#b8b8b8 100%)',
  'dark_room':'linear-gradient(180deg,#0d0d0d 0%,#1a1a1a 50%,#0d0d0d 100%)',
  'convenience':'linear-gradient(180deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%)',
  'rainy_night':'linear-gradient(180deg,#1a1a2e 0%,#2a2a4e 40%,#3a3a5e 100%)'
};
var DEFAULT_BG='linear-gradient(180deg,#18181f 0%,#2a2540 100%)';
function getBg(id){return id&&BG_STYLES[id]?BG_STYLES[id]:DEFAULT_BG}

// ===== 不可信剧本文本的输出编码与白名单 =====
${escapeHTML.toString()}
${safeEnum.toString()}
${safeNumber.toString()}
${safeColor.toString()}

// ===== 角色立绘 SVG =====
function getCharSVG(id,expr){
  var colors={'girl':'#ec5b8e','boy':'#3b82f6','凛':'#a89ad9','少女':'#ec5b8e','少年':'#3b82f6'};
  var c=colors[id]||'#a89ad9';
  return '<svg viewBox="0 0 120 240" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="240" rx="12" fill="rgba(168,154,217,0.08)" stroke="'+c+'" stroke-width="2"/><circle cx="60" cy="55" r="28" fill="'+c+'" opacity="0.3"/><rect x="30" y="90" width="60" height="100" rx="8" fill="'+c+'" opacity="0.2"/><text x="60" y="60" text-anchor="middle" fill="'+c+'" font-size="14" font-weight="600">'+escapeHTML(id)+'</text><text x="60" y="130" text-anchor="middle" fill="'+c+'" font-size="11" opacity="0.6">'+escapeHTML(expr||'default')+'</text></svg>';
}
function getCharColor(id){var c={'girl':'#ec5b8e','boy':'#3b82f6','凛':'#a89ad9'};return c[id]||'#a89ad9'}

// ===== 富文本渲染 =====
${renderRichText.toString()}

// ===== 渲染 =====
function render(){
  var root=document.getElementById('root');
  if(!scene){root.innerHTML='<div class="loading">加载失败</div>';return}
  var bg=getBg(scene.background);
  var elapsed=Math.floor((Date.now()-startTime)/1000);
  var mins=Math.floor(elapsed/60),secs=elapsed%60;
  var shakeClass=scene.effect==='shake'?' screen-shake':'';
  var isNvl=scene.nvlMode&&scene.nvlBlocks&&scene.nvlBlocks.length>0;
  var windowVisible=scene.windowVisible!==false;

  var html='<div class="stage'+shakeClass+'" style="background:'+bg+'" onclick="advance()">';

  // 顶部栏
  html+='<div class="topbar"><div style="display:flex;align-items:center;gap:.8rem"><span style="color:rgba(201,169,110,.6);font-size:.78rem">VN Lite</span><span class="title">'+escapeHTML(scene.title||'')+'</span></div><div class="actions"><span class="stat-info">'+mins+':'+String(secs).padStart(2,'0')+' · '+steps+'步</span><button onclick="event.stopPropagation();restart()">重玩</button></div></div>';

  // 粒子效果
  if(scene.particle&&scene.particle!=='none'){
    var particle=safeEnum(scene.particle,['rain','snow','sakura','firefly'],'');
    if(particle)html+='<div class="particle-layer particle-'+particle+'"></div>';
  }

  // 立绘
  if(scene.characters&&scene.characters.length>0){
    html+='<div class="characters">';
    scene.characters.forEach(function(c){
      var transform=c.transform||{};
      var ts='';
      if(transform.x||transform.y)ts+='translate('+safeNumber(transform.x,-10000,10000,0)+'px,'+safeNumber(transform.y,-10000,10000,0)+'px) ';
      if(transform.scale)ts+='scale('+safeNumber(transform.scale,0,20,1)+') ';
      if(transform.rotate)ts+='rotate('+safeNumber(transform.rotate,-3600,3600,0)+'deg)';
      var style='border-color:'+getCharColor(c.id);
      if(ts)style+=';transform:'+ts.trim();
      if(transform.alpha!==undefined)style+=';opacity:'+safeNumber(transform.alpha,0,1,1);
      var charPosition=safeEnum(c.position,['left','center','right'],'center');
      html+='<div class="char pos-'+charPosition+(c.entering?' entering':'')+'" style="'+style+'">'+getCharSVG(c.id,c.expression)+'</div>';
    });
    html+='</div>';
  }

  // 图片覆盖层
  if(scene.images&&scene.images.length>0){
    html+='<div class="image-overlays">';
    scene.images.forEach(function(img){
      var imagePosition=safeEnum(img.position,['left','center','right','top','bottom'],'center');
      html+='<div class="img-overlay pos-'+imagePosition+'"></div>';
    });
    html+='</div>';
  }

  // 侧边头像
  if(scene.sideImage){
    html+='<div class="side-image">'+getCharSVG(scene.sideImage,'default')+'</div>';
  }

  // 物品栏
  if(scene.inventory&&Object.keys(scene.inventory).length>0){
    html+='<div class="inventory-bar">';
    Object.entries(scene.inventory).forEach(function(entry){
      var item=entry[0],count=entry[1];
      html+='<div class="inv-item"><span>'+escapeHTML(item)+'</span>'+(count>1?'<span class="inv-count">×'+safeNumber(count,0,1000000,0)+'</span>':'')+'</div>';
    });
    html+='</div>';
  }

  // 成就弹窗
  if(scene.achievementTriggered&&scene.achievementTriggered.length>0){
    var achId=scene.achievementTriggered[0];
    var achDef=parsed.achievements&&parsed.achievements[achId];
    var achName=achDef?achDef.name:achId;
    html+='<div class="achievement-popup"><span class="ach-popup-icon">🏆</span><div><div class="ach-popup-label">成就解锁</div><div class="ach-popup-name">'+escapeHTML(achName)+'</div></div></div>';
  }

  // 过渡效果
  if(scene.transition){
    var transitionType=safeEnum(scene.transition.type,['dissolve','fade','slideleft','slideright'],'fade');
    var transitionDuration=safeNumber(scene.transition.duration,0,60,.5);
    html+='<div class="transition-overlay '+transitionType+'" style="animation-duration:'+transitionDuration+'s"></div>';
  }

  // 闪光特效
  if(scene.effect==='flash'){
    html+='<div class="screen-flash"></div>';
  }

  // 结局 / 选项 / 对话 / 输入
  if(scene.ended){
    html+='<div class="ending"><div class="ending-label">— 完 —</div>';
    if(scene.endingText)html+='<div class="ending-text">'+escapeHTML(scene.endingText)+'</div>';
    html+='<div class="ending-playtime">游玩时长 '+mins+'分'+secs+'秒 · '+steps+' 步</div>';
    html+='<button class="ending-btn" onclick="event.stopPropagation();restart()">重新开始</button></div>';
  }else if(scene.inputRequest){
    html+='<div class="input-overlay" onclick="event.stopPropagation()"><div class="input-dialog">';
    html+='<h3>'+escapeHTML(scene.inputRequest.prompt)+'</h3>';
    html+='<input type="text" id="inputField" placeholder="'+escapeHTML(scene.inputRequest.defaultValue||'在此输入...')+'" autofocus onkeydown="if(event.key===\'Enter\')submitInput()"/>';
    if(scene.inputRequest.defaultValue){
      html+='<div class="input-hint">默认值：'+escapeHTML(scene.inputRequest.defaultValue)+'</div>';
    }
    html+='<div class="input-buttons">';
    if(scene.inputRequest.defaultValue){
      html+='<button class="input-btn secondary" onclick="useDefault()">使用默认</button>';
    }
    html+='<button class="input-btn primary" onclick="submitInput()">确认</button></div></div></div>';
  }else if(scene.choices&&scene.choices.length>0){
    // 限时选项
    if(scene.timedChoice&&scene.timedChoice>0){
      var timedChoice=safeNumber(scene.timedChoice,0,86400,0);
      html+='<div class="timed-choice-label">⏱ '+timedChoice+'秒</div>';
      html+='<div class="timed-choice-bar"><div class="timed-choice-fill" style="animation-duration:'+timedChoice+'s"></div></div>';
    }
    html+='<div class="choices">';
    scene.choices.forEach(function(opt,i){
      html+='<button class="choice" onclick="event.stopPropagation();choose('+i+')">'+escapeHTML(opt.text)+'</button>';
    });
    html+='</div>';
  }else if(windowVisible){
    if(isNvl){
      html+='<div class="nvl-box" onclick="event.stopPropagation()">';
      scene.nvlBlocks.forEach(function(block){
        html+='<div class="nvl-line">';
        if(block.speaker)html+='<span class="nvl-speaker">'+escapeHTML(block.speaker)+': </span>';
        html+='<span>'+renderRichText(block.text)+'</span></div>';
      });
      html+='<div class="prompt">▼ 点击继续</div></div>';
    }else if(scene.dialogue){
      html+='<div class="dialogue-box" onclick="event.stopPropagation()">';
      if(scene.dialogue.speaker)html+='<div class="speaker">'+escapeHTML(scene.dialogue.speaker)+'</div>';
      html+='<div class="dialogue-text">'+renderRichText(scene.dialogue.text)+'</div>';
      html+='<div class="prompt">▼ 点击 / 空格继续</div></div>';
    }
  }

  html+='</div>';
  root.innerHTML=html;

  // 自动清理特效
  if(scene.effect){
    if(effectTimer)clearTimeout(effectTimer);
    effectTimer=setTimeout(function(){scene=Object.assign({},scene,{effect:undefined});render()},400);
  }
}

function advance(){
  if(!scene||scene.ended||scene.inputRequest)return;
  if(scene.choices&&scene.choices.length>0)return;
  scene=engine.advance();
  steps++;
  render();
}
function choose(i){
  scene=engine.choose(i);
  steps++;
  render();
}
function submitInput(){
  var field=document.getElementById('inputField');
  var val=field?field.value.trim():'';
  if(!val&&scene.inputRequest&&scene.inputRequest.defaultValue){
    val=scene.inputRequest.defaultValue;
  }
  scene=engine.submitInput(val);
  steps++;
  render();
}
function useDefault(){
  if(scene.inputRequest&&scene.inputRequest.defaultValue){
    var field=document.getElementById('inputField');
    if(field)field.value=scene.inputRequest.defaultValue;
    submitInput();
  }
}
function restart(){
  engine.restart();
  scene=engine.getState();
  steps=0;
  startTime=Date.now();
  render();
}

// 键盘快捷键
document.addEventListener('keydown',function(e){
  if(!scene||scene.ended)return;
  if(scene.inputRequest)return;
  if(scene.choices&&scene.choices.length>0)return;
  if(e.code==='Space'||e.code==='Enter'){
    e.preventDefault();
    advance();
  }
});

// 限时选项超时
var timedChoiceTimer=null;
function checkTimedChoice(){
  if(timedChoiceTimer){clearTimeout(timedChoiceTimer);timedChoiceTimer=null}
  if(scene&&scene.timedChoice&&scene.timedChoice>0&&!scene.ended){
    timedChoiceTimer=setTimeout(function(){
      scene=engine.timedChoiceTimeout();
      steps++;
      render();
      checkTimedChoice();
    },scene.timedChoice*1000);
  }
}

// 暂停自动推进
var pauseTimer=null;
function checkPause(){
  if(pauseTimer){clearTimeout(pauseTimer);pauseTimer=null}
  if(scene&&scene.pause&&!scene.ended){
    pauseTimer=setTimeout(function(){
      advance();
    },scene.pause*1000);
  }
}

// 监听场景变化
var prevScene=null;
function onSceneChange(){
  checkTimedChoice();
  checkPause();
}

// 初始渲染
render();
onSceneChange();

// 覆盖 advance/choose/restart 以触发场景变化检查
var origAdvance=advance;
advance=function(){origAdvance();onSceneChange()};
var origChoose=choose;
choose=function(i){origChoose(i);onSceneChange()};
var origRestart=restart;
restart=function(){origRestart();onSceneChange()};
</script>
</body>
</html>`;
}

function extractTitle(script: string): string {
  const match = script.match(/@title\s+(.+)/);
  return match ? match[1].trim() : 'Untitled';
}

/** 触发下载 */
export function downloadHTML(html: string, filename: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** 导出并下载 */
export function exportAndDownload(script: string) {
  const html = exportStandaloneHTML(script);
  const title = safeFilename(extractTitle(script));
  downloadHTML(html, `${title}.html`);
}
