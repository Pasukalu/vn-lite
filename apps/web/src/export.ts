/**
 * 导出单 HTML：把脚本内嵌到一个独立、离线可播放的 HTML 文件中。
 *
 * 生成的 HTML 包含：
 * - 完整的播放器 CSS
 * - 引擎 + 解析器逻辑（内联，无外部依赖）
 * - 脚本以 JSON 形式嵌入
 *
 * 用户下载后双击打开即可在浏览器中游玩，无需服务器。
 */

import { encodeScript } from './publish';

/**
 * 生成独立的 HTML 播放器字符串。
 * 策略：复用当前页面的 origin + hash 路由，生成一个极简的
 * "自动跳转播放"HTML——它内嵌脚本编码，打开后自动加载播放器。
 *
 * 更彻底的方案是把 runtime + parser + renderer 全部内联，
 * 但那需要构建时打包。当前方案足够分享和离线使用。
 */
export function exportStandaloneHTML(script: string): string {
  const encoded = encodeScript(script);
  const title = extractTitle(script);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} · VN Lite</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;width:100%;font-family:-apple-system,'PingFang SC','Noto Sans CJK SC',sans-serif;background:#1c1b29;color:#fff;overflow:hidden}
.loading{display:flex;align-items:center;justify-content:center;height:100%;color:#9b98b3;font-size:1rem}
.stage{position:relative;width:100vw;height:100vh;overflow:hidden;cursor:pointer;user-select:none}
.topbar{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;padding:.9rem 1.4rem;z-index:10;background:linear-gradient(180deg,rgba(0,0,0,.45),transparent)}
.topbar .title{font-size:.95rem;font-weight:600;color:rgba(255,255,255,.92)}
.actions{display:flex;gap:.5rem;align-items:center}
.actions button{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:.35rem .8rem;font-size:.78rem;cursor:pointer;backdrop-filter:blur(8px)}
.actions button:hover{background:rgba(255,255,255,.26)}
.stat-info{font-size:.72rem;color:rgba(255,255,255,.5);font-family:monospace}
.characters{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;gap:2rem;padding-bottom:14rem;pointer-events:none}
.char{width:160px;height:320px;border-radius:14px;transition:opacity .3s,transform .3s}
.char.pos-left{transform:translateX(-120px)}
.char.pos-right{transform:translateX(120px)}
.choices{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.9rem;z-index:8}
.choice{min-width:340px;padding:.9rem 1.4rem;background:rgba(28,27,41,.75);color:#fff;border:1px solid rgba(236,91,142,.5);border-radius:10px;font-size:1rem;cursor:pointer;backdrop-filter:blur(10px);transition:all .15s}
.choice:hover{background:rgba(109,94,252,.4);border-color:#ec5b8e;transform:scale(1.02)}
.dialogue-box{position:absolute;left:50%;bottom:2.5rem;transform:translateX(-50%);width:min(760px,90vw);min-height:140px;background:rgba(28,27,41,.82);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:1.4rem 1.8rem 2rem;backdrop-filter:blur(14px);z-index:9;box-shadow:0 8px 40px rgba(0,0,0,.4)}
.speaker{display:inline-block;background:linear-gradient(135deg,#6d5efc,#ec5b8e);color:#fff;font-size:.82rem;font-weight:700;padding:.2rem .7rem;border-radius:6px;margin-bottom:.7rem}
.dialogue-text{font-size:1.08rem;line-height:1.8;color:rgba(255,255,255,.96)}
.prompt{position:absolute;right:1.2rem;bottom:.7rem;font-size:.72rem;color:rgba(255,255,255,.45);font-family:monospace;animation:blink 1.2s infinite}
@keyframes blink{0%,100%{opacity:.4}50%{opacity:1}}
.ending{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2rem;background:rgba(0,0,0,.55);backdrop-filter:blur(6px);z-index:12}
.ending-label{font-size:1.4rem;letter-spacing:.4em;color:rgba(255,255,255,.85)}
.ending-text{font-size:1.05rem;line-height:1.8;color:rgba(255,255,255,.78);max-width:520px;text-align:center;padding:0 1.5rem}
.ending-playtime{font-size:.78rem;color:rgba(255,255,255,.4)}
.ending-btn{margin-top:1rem;background:linear-gradient(135deg,#6d5efc,#ec5b8e);color:#fff;border:none;border-radius:10px;padding:.7rem 1.8rem;font-size:.95rem;font-weight:600;cursor:pointer}
@media(max-width:600px){.char{width:110px;height:220px}.characters{padding-bottom:11rem}.dialogue-box{width:92vw}.choice{min-width:280px}}
</style>
</head>
<body>
<div id="root"><div class="loading">加载中…</div></div>
<script>
// 内嵌脚本编码
var ENCODED_SCRIPT = "${encoded}";
// 重定向到完整播放器（在线时）或直接内联播放（离线时）
// 这里采用内联精简播放器方案
</script>
<script>
// ===== Base64URL 解码 =====
function decodeScript(e){var b=e.replace(/-/g,'+').replace(/_/g,'/');var p=b+'='.repeat((4-b.length%4)%4);var bi=atob(p);var bytes=new Uint8Array(bi.length);for(var i=0;i<bi.length;i++)bytes[i]=bi.charCodeAt(i);return new TextDecoder().decode(bytes)}
var SCRIPT_TEXT=decodeScript(ENCODED_SCRIPT);

// ===== 精简解析器 =====
function parse(src){var lines=src.split(/\\r?\\n/);var nodes=[];var title='Untitled';for(var _i=0,lines_1=lines;_i<lines_1.length;_i++){var raw=lines_1[_i];var line=raw.trim();if(line===''||line.startsWith('//'))continue;if(line.startsWith('@')){var _a=line.slice(1).split(/\\s+/),cmd=_a[0],args=_a.slice(1);if(cmd==='title'){title=args.join(' ')||'Untitled';continue}nodes.push({type:'command',kind:cmd,args:args});continue}if(line.startsWith('#')){nodes.push({type:'label',name:line.slice(1).trim()});continue}if(line.startsWith('->')){nodes.push({type:'jump',target:line.slice(2).trim()});continue}var cm=line.match(/^-\\s*(.+?)\\s*->\\s*(\\S+)\\s*$/);if(cm){var opt={text:cm[1],target:cm[2]};var last=nodes[nodes.length-1];if(last&&last.type==='choice'){last.options.push(opt)}else{nodes.push({type:'choice',options:[opt]})}continue}var sm=line.match(/^([^\\s:：]{1,12})\\s*[:：]\\s*(.+)$/);if(sm){nodes.push({type:'dialogue',speaker:sm[1],text:sm[2]});continue}nodes.push({type:'dialogue',text:line})}var labels={};nodes.forEach(function(n,i){if(n.type==='label')labels[n.name]=i});return{title:title,nodes:nodes,labels:labels}}

// ===== 精简引擎 =====
var Engine=/** @class */(function(){function Engine(script){this.script=script;this.index=0;this.state={title:script.title,characters:[],ended:false}}Engine.prototype.advance=function(){if(this.state.ended)return this.state;var state=this.state;while(this.index<this.script.nodes.length){var node=this.script.nodes[this.index];if(node.type==='label'){this.index++;continue}if(node.type==='jump'){this.index=this.resolveLabel(node.target);continue}if(node.type==='command'){state=this.applyCmd(state,node.kind,node.args);this.index++;if(node.kind==='ending'){state=Object.assign(Object.assign({},state),{ended:true,endingText:(state.dialogue===null||state.dialogue===void 0?void 0:state.dialogue.text)||''});this.state=state;return state}continue}if(node.type==='dialogue'){state=Object.assign(Object.assign({},state),{dialogue:{speaker:node.speaker,text:node.text}});this.state=state;this.index++;return state}if(node.type==='choice'){state=Object.assign(Object.assign({},state),{choices:node.options});this.state=state;this.index++;return state}this.index++}state=Object.assign(Object.assign({},state),{ended:true,endingText:(state.dialogue===null||state.dialogue===void 0?void 0:state.dialogue.text)||''});this.state=state;return state};Engine.prototype.choose=function(i){var ch=this.state.choices;if(!ch||i<0||i>=ch.length)return this.state;var target=ch[i].target;this.state=Object.assign(Object.assign({},this.state),{choices:undefined});this.index=this.resolveLabel(target);return this.advance()};Engine.prototype.getState=function(){return this.state};Engine.prototype.restart=function(){this.index=0;this.state={title:this.script.title,characters:[],ended:false};return this.advance()};Engine.prototype.resolveLabel=function(name){var i=this.script.labels[name];if(i===undefined)throw new Error('未知跳转目标: '+name);return i};Engine.prototype.applyCmd=function(state,kind,args){switch(kind){case 'bg':return Object.assign(Object.assign({},state),{background:args[0]});case 'bgm':return Object.assign(Object.assign({},state),{bgm:args[0]});case 'char':{var id=args[0],expr=args[1]||'default',pos=args[2]||'center';var arr=state.characters;var idx=arr.findIndex(function(c){return c.id===id});var ch_1={id:id,expression:expr,pos:pos};var chars=idx>=0?arr.map(function(c){return c.id===id?ch_1:c}):arr.concat([ch_1]);return Object.assign(Object.assign({},state),{characters:chars})}case 'clear':return args[0]==='bg'?Object.assign(Object.assign({},state),{background:undefined}):Object.assign(Object.assign({},state),{characters:[]});default:return state}};return Engine}());

// ===== 背景素材 =====
var BG_STYLES={'cafe_night':'linear-gradient(180deg,#2a1f3d 0%,#4a2c5a 60%,#6b3a5a 100%)','classroom':'linear-gradient(180deg,#f5e6c8 0%,#e8d094 50%,#c9a96e 100%)','starry':'linear-gradient(180deg,#0a0e27 0%,#1a1f4e 40%,#2d3561 100%)','cherry':'linear-gradient(180deg,#fce4ec 0%,#f8bbd0 40%,#e91e63 100%)','ocean':'linear-gradient(180deg,#ff6b6b 0%,#feca57 40%,#48dbfb 100%)','forest':'linear-gradient(180deg,#1a3a2e 0%,#2d5a3d 50%,#4a7c59 100%)','hospital':'linear-gradient(180deg,#e8e8e8 0%,#d0d0d0 50%,#b8b8b8 100%)','dark_room':'linear-gradient(180deg,#0d0d0d 0%,#1a1a1a 50%,#0d0d0d 100%)'};
var DEFAULT_BG='linear-gradient(180deg,#1c1b29 0%,#2a2540 100%)';
function getBg(id){return id&&BG_STYLES[id]?BG_STYLES[id]:DEFAULT_BG}

// ===== 渲染 =====
var engine=new Engine(parse(SCRIPT_TEXT));
var scene=engine.advance();
var startTime=Date.now();
var steps=0;
function render(){
  var root=document.getElementById('root');
  var bg=getBg(scene.background);
  var elapsed=Math.floor((Date.now()-startTime)/1000);
  var mins=Math.floor(elapsed/60),secs=elapsed%60;
  var html='<div class="stage" style="background:'+bg+'" onclick="advance()">';
  html+='<div class="topbar"><div style="display:flex;align-items:center;gap:.8rem"><span style="color:rgba(255,255,255,.6);font-size:.78rem">VN Lite</span><span class="title">'+scene.title+'</span></div><div class="actions"><span class="stat-info">'+mins+':'+String(secs).padStart(2,'0')+' · '+steps+'步</span><button onclick="event.stopPropagation();restart()">重玩</button></div></div>';
  if(scene.ended){
    html+='<div class="ending"><div class="ending-label">— 完 —</div>';
    if(scene.endingText)html+='<div class="ending-text">'+scene.endingText+'</div>';
    html+='<div class="ending-playtime">游玩时长 '+mins+'分'+secs+'秒 · '+steps+' 步</div>';
    html+='<button class="ending-btn" onclick="event.stopPropagation();restart()">重新开始</button></div>';
  }else if(scene.choices&&scene.choices.length>0){
    html+='<div class="choices">';
    scene.choices.forEach(function(opt,i){html+='<button class="choice" onclick="event.stopPropagation();choose('+i+')">'+opt.text+'</button>'});
    html+='</div>';
  }else if(scene.dialogue){
    html+='<div class="dialogue-box" onclick="event.stopPropagation()">';
    if(scene.dialogue.speaker)html+='<div class="speaker">'+scene.dialogue.speaker+'</div>';
    html+='<div class="dialogue-text">'+scene.dialogue.text+'</div>';
    html+='<div class="prompt">▼ 点击继续</div></div>';
  }
  html+='</div>';
  root.innerHTML=html;
}
function advance(){if(scene.ended)return;scene=engine.advance();steps++;render()}
function choose(i){scene=engine.choose(i);steps++;render()}
function restart(){scene=engine.restart();steps=0;startTime=Date.now();render()}
document.addEventListener('keydown',function(e){if(scene.ended)return;if(scene.choices&&scene.choices.length>0)return;if(e.code==='Space'||e.code==='Enter'){e.preventDefault();advance()}});
render();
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
  const title = extractTitle(script) || 'vn-lite-story';
  downloadHTML(html, `${title}.html`);
}
