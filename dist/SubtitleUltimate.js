// Subtitle Ultimate 1.0.0 — Rex 原生聚合字幕模块（单文件构建产物，请勿直接编辑；源码在 src/，由 build.mjs 拼接）

/* ===== src/metadata.js ===== */
// Subtitle Ultimate — Rex 原生聚合字幕模块（单文件成品由 build.mjs 拼接 src/ 生成）
// 唯一字幕入口 loadSubtitle：播放上下文进入后，函数内完成多源并行搜索、评分排序与逐条取链，
// 直接返回标准字幕数组 [{ url, title, lang, customHeaders }]（官方 guide {#playback} 契约）。
var WidgetMetadata = {
"id": "rex.subtitle.ultimate",
"title": "Subtitle Ultimate",
"description": "多源聚合字幕：OpenSubtitles、射手网、SubDL、SubSource 并行搜索，中文字幕优先，按季集、发行版本与双语特效评分排序，取链失败自动尝试其他候选。",
"author": "Subtitle Ultimate",
"version": "1.0.0",
"requiredVersion": "0.0.1",
"modules": [
{
"id": "loadSubtitle",
"title": "加载字幕",
"functionName": "loadSubtitle",
"type": "subtitle",
"cacheDuration": 0,
"params": [
{
"name": "assrtToken",
"title": "射手网 Token",
"type": "input",
"value": ""
},
{
"name": "assrtEnabled",
"title": "射手网 ASSRT",
"type": "enumeration",
"value": "yes",
"enumOptions": [
{ "title": "开启", "value": "yes" },
{ "title": "关闭", "value": "no" }
]
},
{
"name": "openSubtitlesKey",
"title": "OpenSubtitles API Key",
"type": "input",
"value": ""
},
{
"name": "openSubtitlesEnabled",
"title": "OpenSubtitles",
"type": "enumeration",
"value": "yes",
"enumOptions": [
{ "title": "开启", "value": "yes" },
{ "title": "关闭", "value": "no" }
]
},
{
"name": "subdlKey",
"title": "SubDL API Key",
"type": "input",
"value": ""
},
{
"name": "subdlEnabled",
"title": "SubDL",
"type": "enumeration",
"value": "yes",
"enumOptions": [
{ "title": "开启", "value": "yes" },
{ "title": "关闭", "value": "no" }
]
},
{
"name": "subSourceKey",
"title": "SubSource API Key",
"type": "input",
"value": ""
},
{
"name": "subSourceEnabled",
"title": "SubSource",
"type": "enumeration",
"value": "yes",
"enumOptions": [
{ "title": "开启", "value": "yes" },
{ "title": "关闭", "value": "no" }
]
},
{
"name": "diagnostics",
"title": "诊断日志",
"type": "enumeration",
"value": "no",
"enumOptions": [
{ "title": "关闭", "value": "no" },
{ "title": "开启", "value": "yes" }
]
}
]
}
]
};
// 个人版默认配置（仅个人构建注入真实值；公开/干净构建恒为空字符串）。
// cfg() 读取顺序：模块参数优先，参数为空时回退到这里。
const PERSONAL_DEFAULTS = Object.freeze({"assrtToken": "", "openSubtitlesKey": "", "subdlKey": "", "subSourceKey": ""});
function cfg(p,k){return str(p[k]).trim() || str(PERSONAL_DEFAULTS[k]).trim();}

/* ===== src/utils/text.js ===== */
// utils/text.js — 字符串与标题处理工具（自 0.3.0 已验证实现复用）
function str(v){return v==null?'':String(v);}
function asArray(v){
if(Array.isArray(v))return v;
if(v&&typeof v==='object'){
if(typeof v.f==='string'||typeof v.name==='string'||typeof v.path==='string')return [v];
return Object.values(v).filter(x=>x&&typeof x==='object');
}
return [];
}
function query(o){return Object.keys(o).filter(k=>o[k]!==''&&o[k]!=null).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(o[k])).join('&');}
function utf8Len(s){return encodeURIComponent(str(s)).replace(/%[0-9A-F]{2}/gi,'x').length;}
function smallHash(s){
let x=2166136261;
for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);
return (x>>>0).toString(36);
}
function cleanTitle(raw){
let s=str(raw).trim();
if(!s)return '';
let looksLikeFile=/\.(?:mp4|mkv|avi|ts|m2ts|mov|wmv|flv|rmvb|webm)$/i.test(s)||/(?:S\d{1,2}[._-]*E\d{1,3}|2160p|1080p|720p|480p|4K|Blu[._-]?Ray|BDRip|REMUX|WEB[._-]?DL|WEB[._-]?RIP|HDTV|x264|x265|H\.?264|H\.?265|HEVC)/i.test(s);
if(!looksLikeFile)return s;
s=s.replace(/\.(?:mp4|mkv|avi|ts|m2ts|mov|wmv|flv|rmvb|webm)$/i,'');
s=s.replace(/[._-]+S\d{1,2}[._-]*E\d{1,3}.*$/i,'');
s=s.replace(/[.(（]?.*$/,'');
s=s.replace(/[._-]+(?:2160p|1080p|720p|480p|4K|Blu[._-]?Ray|BDRip|REMUX|WEB[._-]?DL|WEB[._-]?RIP|HDTV|x264|x265|H\.?264|H\.?265|HEVC).*$/i,'');
return s.replace(/[._]+/g,' ').replace(/[\s-]+$/,'').trim()||str(raw).trim();
}
function numeral(s){
if(/^\d+$/.test(s))return +s;
const v=x=>'零一二三四五六七八九'.indexOf(x);
if(s.includes('十')){const [a,b]=s.split('十');return (a?v(a):1)*10+(b?v(b):0)}
return v(s);
}
// 把中文季集表述、NxM 表述等统一成 Sxx / Exx 标记，供季集识别使用
function labels(t){
return str(t).normalize('NFKC')
.replace(/第\s*([一二三四五六七八九十零\d]+)\s*季/gi,(_,s)=>' S'+numeral(s)+' ')
.replace(/第\s*([一二三四五六七八九十零\d]+)\s*[集话話回]/gi,(_,s)=>' E'+numeral(s)+' ')
.replace(/(?:^|[^a-z0-9])(\d{1,2})x(\d{1,3})(?!\d)/gi,' S$1E$2 ')
.replace(/(?:^|[^a-z])Season[._-]*(\d{1,2})/ig,' S$1 ')
.replace(/(?:^|[^a-z])Episode[._-]*(\d{1,3})/ig,' E$1 ')
.replace(/(?:^|[ /\\])(\d{1,3})(?=\.(?:ass|ssa|srt|vtt|chs|cht|zh|en)\b)/ig,' E$1 ');
}
// 语言与格式标记识别：双语/简体/繁体/中文/ASS 格式/特效
function flags(t){
t=str(t);
let dual=/langdou|双语|雙語|中英|简英|簡英|繁英|(?:lang)?(?:chs|cht|chi)[._+-]*(?:lang)?eng|(?:lang)?eng[._+-]*(?:lang)?(?:chs|cht|chi)|zh[._+-]*en|en[._+-]*zh|bilingual|\bze\b/i.test(t);
let simp=/简体|簡體|简中|简英|chs|zh-cn|zh-hans|\bsc\b/i.test(t);
let trad=/繁体|繁體|繁中|繁英|cht|zh-tw|zh-hant|\.(?:tc)\.(?:ass|ssa|srt|vtt)\b|\[tc\]|(?:chs|cht|gb|big5|sc|eng|jp|jpn)[._&/-]+tc\b|\btc[._&/-]+(?:chs|cht|gb|big5|sc|eng|jp|jpn|ass|ssa|srt|vtt)\b|tc字幕/i.test(t);
let zh=dual||simp||trad||/中文|汉语|漢語|chinese|\bchi\b|\bzh\b|\bzh_cn\b/i.test(t);
let hasAssFormat=/(?:\.(?:ass|ssa)\b|\[(?:ass|ssa)\]|\b(?:ass|ssa)(?:特效|字幕|格式|版)\b|(?:^|[\s|/])(?:ass|ssa)(?:$|[\s|/]))/i.test(t);
let ass=hasAssFormat||(/\b(?:ass|ssa)\b/i.test(t)&&!/kick[._-]*ass|bad[._-]*ass/i.test(t));
let fx=/特效|特効|特效版|\bfx\b|karaoke/i.test(t);
return {dual,simp,trad,zh,ass,fx};
}

/* ===== src/core/log.js ===== */
// core/log.js — 诊断日志（F18）：结构化 console 输出，由模块参数 diagnostics 开关。
// 关闭时只保留两行汇总日志（候选数 / 成功取链数），与 0.3.0 行为一致。
let DIAG=false;
function diagSet(p){DIAG=str(p&&p.diagnostics)==='yes';}
function diag(event,data){
if(!DIAG)return;
try{console.log('[SU] '+JSON.stringify(Object.assign({ev:event},data||{})));}catch(_){console.log('[SU] '+event);}
}
function summaryLog(msg){console.log('[SubtitleUltimate] '+msg);}

/* ===== src/core/http.js ===== */
// core/http.js — 网络层：只用 Widget.http；非 2xx 由宿主直接抛异常，容错靠调用方 try/catch。
async function http(method,url,headers,body){
let h=headers||{};
if(method==='GET'){
let r=await Widget.http.get(url,{headers:h});
return r.data;
}
let payload=body;
if(payload!=null&&typeof payload==='object'&&/application\/json/i.test(h['Content-Type']||h['content-type']||'')){
payload=JSON.stringify(payload);
}
let r=await Widget.http.post(url,payload,{headers:h});
return r.data;
}
async function json(method,url,headers,body){
let d=await http(method,url,headers,body);
return typeof d==='string'?JSON.parse(d):d;
}
// 单源超时护栏（F02）：宿主无 setTimeout 时退化为直接等待原 Promise
function withTimeout(promise,ms){
if(typeof setTimeout!=='function'||typeof clearTimeout!=='function')return promise;
let timer;
let p=typeof promise.finally==='function'?promise.finally(()=>clearTimeout(timer)):promise;
return Promise.race([
p,
new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('Timeout after '+ms+'ms')),ms);})
]);
}
function safeUrl(u){u=str(u).trim();if(/^\/\//.test(u))u='https:'+u;if(!/^https:\/\//i.test(u))throw Error('仅支持 HTTPS 下载');return u;}
function httpsUrl(u){u=str(u).trim();if(/^\/\//.test(u))return 'https:'+u;return u.replace(/^http:\/\//i,'https://');}

/* ===== src/cache/store.js ===== */
// cache/store.js — 缓存层（F15）：Widget.storage 持久化 + 内存兜底。
// 两类缓存：①通用候选缓存（引擎按上下文签名存搜索候选，30 分钟）；
// ②源内缓存（如 ASSRT 搜索池、SubSource 影片 ID 映射），由各适配器自行使用 memoGet/memoPut。
const localMemo=new Map();
async function memoGet(key){
try{const x=Widget.storage.get(key);if(x)return JSON.parse(x)}catch(_){}
return localMemo.get(key);
}
async function memoPut(key,value){
localMemo.set(key,value);
if(localMemo.size>35)localMemo.delete(localMemo.keys().next().value);
try{Widget.storage.set(key,JSON.stringify(value))}catch(_){}
}
// 候选缓存里只存可序列化字段（解析直链所需的 id/source/name/description/popularity/hi/langHint/pageUrl）
function candidateSnapshot(list){
return list.map(x=>({
id:x.id,source:x.source,name:x.name,description:x.description,
popularity:x.popularity||0,hi:!!x.hi,langHint:x.langHint||'',pageUrl:x.pageUrl||''
}));
}

/* ===== src/core/context.js ===== */
// core/context.js — 影视信息识别层：把播放上下文（guide {#playback}）归一化为内部媒体对象。
// F04：TMDB/IMDb ID 提取；F05：季集识别（上下文直给或从标题/文件名解析 SxxExx）。
function info(p){
let rawTitle=str(p.seriesName||p.title||p.keyword||p.query||p.name||p.videoName||p.mediaName).trim();
let file=str(p.fileName||p.filename||p.filePath||p.path||p.link).trim();
let season=p.season==null||p.season===''?null:Number(p.season);
let episode=p.episode==null||p.episode===''?null:Number(p.episode);
if(!Number.isInteger(episode)||episode<1)episode=null;
if(!Number.isInteger(season)||season<0||(season===0&&episode===null))season=null;
if(episode===null||season===null){
let se=(rawTitle+' '+file).match(/S(\d{1,2})[._-]*E(\d{1,3})/i);
if(se){if(season===null)season=+se[1];if(episode===null)episode=+se[2];}
}
let title=cleanTitle(rawTitle);
if(!title&&file)title=cleanTitle(str(file).split(/[\\/]/).pop());
if(!file&&title!==rawTitle)file=rawTitle;
let tag=season!==null&&episode!==null?'S'+String(season).padStart(2,'0')+'E'+String(episode).padStart(2,'0'):'';
let year=str(p.year||p.premiereDate||p.releaseDate||(rawTitle+' '+file)).match(/\b(19|20)\d{2}\b/);
let imdbMatch=str(p.imdbId).trim().match(/^(?:tt)?(\d+)$/i);
return {
title,
original:cleanTitle(p.originalTitle||p.englishTitle),
season,
episode,
tag,
year:year?year[0]:'',
imdb:imdbMatch?imdbMatch[1]:'',
tmdb:str(p.tmdbId).trim(),
file,fps:Number(p.fps||p.frameRate)||0,
type:p.type==='tv'||p.mediaType==='tv'||episode!==null?'tv':'movie'
};
}

/* ===== src/matching/score.js ===== */
// matching/score.js — 匹配与评分层：季集校验、标题匹配、相关性过滤、评分排序、去重指纹。
// 基础实现复用 0.3.0 已验证逻辑；评分维度（语言/版本/季集/热度/听障）为净室实现：
// 只借鉴社区通行的维度划分（见调研报告），权重常量为本项目自拟，未复制任何 GPL 代码。
function legacyEpisodeOK(t,m){
if(m.episode===null)return true;
let x=str(t);
let se=[...x.matchAll(/S(\d{1,2})[._-]*E(\d{1,3})(?:[._-]*(?:E|-E)(\d{1,3})|-(\d{1,3})(?![0-9a-zA-Z]))?/ig)];
if(se.length){
return se.some(a=>{
let s=+a[1], start=+a[2], rawEnd=a[3]||a[4], end=start;
if(rawEnd){
let n=+rawEnd;
let isCodec=/^(?:264|265)$/.test(rawEnd)&&start<200;
if(a[3]||(n>=start&&n-start<=60&&!isCodec))end=n;
}
return (m.season===null||s===m.season)&&m.episode>=start&&m.episode<=end;
});
}
let ep=[];
for(let a of x.matchAll(/(?:\bEP[._-]*(\d{1,3})(?![0-9a-zA-Z])|第\s*(\d{1,3})\s*[集话話回]|\[(\d{1,3})(?:v\d)?\])/ig)){
let raw=a[1]||a[2]||a[3];
if(a[3]&&/^(?:264|265)$/.test(raw))continue;
ep.push(+raw);
}
if(!ep.length)return true;
return ep.includes(m.episode);
}
function marked(t){return /(?:^|[^a-z])(?:S\d{1,2}[._-]*)?E(?:P)?[._-]*\d{1,3}(?!\d)|\[\d{1,3}\]/i.test(labels(t))}
function episodeOK(t,m){
const s=labels(str(t).replace(/全[0-9]+集/g,'全集'));
if(m.episode==null)return m.type!=='movie'||!/(?:^|[^a-z])S\d{1,2}[._-]*E\d{1,3}/i.test(s);
const seasons=Array.from(s.matchAll(/(?:^|[^a-z])S(\d{1,2})(?=E|[^\da-z]|$)/ig),x=>+x[1]);
if(m.season!=null&&seasons.length&&!seasons.includes(m.season))return false;
if(/(?:^|[^a-z])S\d{1,2}[._-]*E\d/i.test(s))return legacyEpisodeOK(s,m);
const tags=Array.from(s.matchAll(/(?:^|[^a-z])E(?:P)?[._-]*(\d{1,3})(?!\d)(?:\s*[-~至]\s*E?(\d{1,3})(?!\d))?/ig));
if(tags.length)return tags.some(x=>+x[1]===m.episode||(+x[1]<=m.episode&&m.episode<=+x[2]&&+x[2]-x[1]<=60));
return legacyEpisodeOK(s,m);
}
// 发行版本识别（F14）：载体类型（光盘/WEB/电视）＋平台标记（NF/AMZN/ATVP…）
function releaseInfo(t){
const s=str(t);
const edition=/blu[._-]?ray|b[dr]rip|remux|bdrip/i.test(s)?'disc':/web[._-]?(dl|rip)/i.test(s)?'web':/HDTV/i.test(s)?'tv':'';
const platform=(s.match(/(?:^|[._-])(NF|Netflix|AMZN|Amazon|ATVP|AppleTV|DSNP|HMAX)(?=[._-]|$)/i)||[])[1]||'';
return {edition,platform:platform.toUpperCase().replace('NETFLIX','NF').replace('AMAZON','AMZN').replace('APPLETV','ATVP')};
}
function titleMatch(text,m){
const clean=x=>str(x).normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]+/g,' ').trim();
const label=clean(text);
return [m.title,m.original].some(name=>{
const q=clean(str(name).replace(/第[零一二三四五六七八九十\d]+季|\bS\d{1,2}\b|\((?:19|20)\d{2}\)/gi,''));
if(!q)return false;
if(/^[a-z0-9]+$/.test(q))return (' '+label+' ').split(' '+q+' ').slice(1).some(t=>/^(?:$|s\d|e\d|season |episode |(?:19|20)\d{2}|[0-9]+p|web|blu|hd|nf |bd|amzn|atvp|chs|cht|eng|zh |[\u3400-\u9fff])/i.test(t));
return label.split(' ').some(w=>w===q||w.startsWith(q)&&/^(?:第|全集|全\d|全季|[Ss]\d|简|繁|中英|20\d\d|19\d\d)/.test(w.slice(q.length)))||q.length>=4&&label.replace(/ /g,'').includes(q.replace(/ /g,''));
});
}
function packMatch(x,m){
if(m.episode==null)return false;
return /整季|全集|全季|complete|season.pack/i.test(x.name+' '+x.description)&&episodeOK(x.name,m);
}
// 相关性过滤：ID 直查的源（SubDL/OpenSubtitles/SubSource）在有 ID 时直接可信；
// 其余情形要求标题匹配，剧集还要求带集标记或整季包标记。
function relevant(x,m){
if((m.tmdb||m.imdb)&&['SubDL','OpenSubtitles','SubSource'].includes(x.source))return true;
if(!m.title&&!m.original)return false;
if(m.episode!=null&&!marked(x.name+' '+x.description)&&!packMatch(x,m)&&!/(?:第[一二三四五六七八九十0-9]+季|S[0-9]{1,2}\b)/i.test(x.name+' '+x.description))return false;
return titleMatch(x.name+' '+str(x.description).slice(0,180),m);
}
// 评分（F03 中文优先 / F11 智能排序 / F13 双语加权 / F14 发行版本匹配）：
// 基础分由语言形态决定（双语简体 > 双语 > 简体 > 中文未标 > 繁体 > 非中文），
// 再叠加 ASS/特效、集标记、发行版本与平台一致性、帧率、年份、热度，扣机翻/forced/听障。
function rank(t,m,x){
if(!episodeOK(t,m))return -1;
const f=flags(t),a=releaseInfo(m.file),b=releaseInfo(t);
let score=f.dual?(f.simp?115:f.trad?94:105):f.simp?72:f.trad?50:f.zh?63:12;
if(f.zh)score+=(f.ass?10:0)+(f.fx?9:0);
if(m.episode!=null&&marked(t))score+=42;
if(a.edition&&b.edition)score+=a.edition===b.edition?16:-25;
if(a.platform&&b.platform)score+=a.platform===b.platform?12:-16;
const fps=+(str(t).match(/(23\.976|24|25|29\.97|30)\s*fps/i)||[])[1];
if(m.fps&&fps)score+=Math.abs(m.fps-fps)<0.04?8:-20;
if(m.type==='movie'&&m.year){
const years=str(t).match(/\b(?:19|20)\d{2}\b/g)||[];
if(years.length&&!years.includes(m.year))score-=45;
}
if(/精校|校订|校訂|proper/i.test(t))score+=5;
if(/机翻|機翻|machine.translat|AI翻译/i.test(t))score-=23;
if(/forced|仅外语|仅强制|仅标识|仅特效/i.test(t))score-=65;
if(x){
if(x.popularity>0)score+=Math.min(8,Math.floor(Math.log10(1+x.popularity))*2);
if(x.hi)score-=30;
}
return Math.max(0,score);
}
// 候选构造：extra 可带 popularity（下载量）、hi（听障轨）、langHint（源端语言代码提示）、pageUrl
function make(src,id,name,meta,extra){
let t=[name,meta].filter(Boolean).join(' ');
let f=flags(t);
return Object.assign({
id:str(id),
name:str(name),
language:f.dual?'中英双语（标注）':f.simp?'简体中文':f.trad?'繁体中文':f.zh?'中文':'其他',
description:str(meta),
source:src,
popularity:0,
hi:false,
langHint:'',
pageUrl:''
},extra||{});
}
// 输出语言代码：源端提示优先，其次按标题语言标记推断（双语默认归简体 zh-CN 并在标题中注明来源）
function langCode(item){
if(item.langHint==='zh-CN'||item.langHint==='zh-TW')return item.langHint;
const f=flags(item.name+' '+item.description);
if(f.simp)return 'zh-CN';
if(f.trad)return 'zh-TW';
if(f.zh)return 'zh-CN';
return 'und';
}
// 去重指纹（F12）：归一化标题 + 语言代码；同指纹只保留评分最高的一条（URL 级去重在取链阶段另行处理）
function fingerprint(item){
const n=str(item.name).normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g,'');
return n+'|'+langCode(item);
}
// 在一包文件（ASSRT detail / 通用文件列表）里挑最适合当前集的文件
function bestFile(files,m){
const candidates=asArray(files)
.filter(f=>/\.(ass|ssa|srt|vtt)$/i.test(str(f.f||f.name||f.path))&&episodeOK(f.f||f.name||f.path,m))
const label=f=>f.f||f.name||f.path;
const exact=candidates.filter(f=>marked(label(f)));
if(m.episode!=null&&!exact.length&&asArray(files).length>1)return null;
return (m.episode!=null&&exact.length?exact:candidates)
.sort((a,b)=>rank(b.f||b.name||b.path,m)-rank(a.f||a.name||a.path,m))[0];
}

/* ===== src/providers/base.js ===== */
// providers/base.js — 字幕源调度层（架构形态借鉴 SubSense 的 BaseProvider/ProviderManager，MIT，见 THIRD_PARTY_NOTICES.md）：
// 每个适配器是一个普通对象：
//   {
//     name: 'ASSRT',                 // 展示名（与候选 source 字段一致）
//     keyParam: 'assrtToken',        // 该源的 Key 参数名（F10 独立配置）
//     enableParam: 'assrtEnabled',   // 该源的启停参数名（F16 独立启停）
//     usable(p): bool,               // 开关开启且 Key 非空才参与搜索
//     search(p, m): Promise<candidate[]>,   // 只搜不取链，失败抛错由引擎隔离（F09）
//     resolve(p, candidate, m): Promise<{url, headers}>  // 把候选解析成最终直链，失败抛错由引擎跳过
//   }
// 引擎只通过 PROVIDERS 注册表调度，不直接依赖任何具体源。
const PROVIDERS=[];
function registerProvider(provider){PROVIDERS.push(provider);}
function providerUsable(provider,p){
if(provider.enableParam&&str(p[provider.enableParam])==='no')return false;
if(provider.keyParam&&!cfg(p,provider.keyParam))return false;
return true;
}

/* ===== src/providers/assrt.js ===== */
// providers/assrt.js — 射手网 ASSRT 适配器（官方 API，Token 认证；接口调用复用 0.3.0 已验证实现）
// 搜索：GET /v1/sub/search?q=&cnt=15&filelist=1（无 ID 搜索，靠关键词/文件名）
// 取链：GET /v1/sub/detail?id= 后在 filelist 中按季集与评分挑文件；整包 zip 仅在单文件且集号吻合时直出（F08a 源端可得形态）
const ASSRT_API='https://api.assrt.net/v1';
function assrtHeaders(p){return {Authorization:'Bearer '+cfg(p,'assrtToken'),Accept:'application/json'};}
registerProvider({
name:'ASSRT',
keyParam:'assrtToken',
enableParam:'assrtEnabled',
async search(p,m){
const terms=[m.title,m.original].filter((t,i,a)=>t&&a.indexOf(t)===i&&utf8Len(t)>=3);
if(!terms.length)return [];
async function requestTerm(title){
const q=m.type==='tv'?title:[title,m.year].filter(Boolean).join(' ');
const k='ass.pool.'+smallHash(q);
const old=await memoGet(k);
if(old&&old.q===q&&old.until>Date.now()&&!p.refresh)return old.items;
const data=await json('GET',ASSRT_API+'/sub/search?'+query({q,cnt:15,filelist:1}),assrtHeaders(p));
if(data.status!==0)return [];
const items=asArray(data.sub&&data.sub.subs).map(s=>({
id:s.id,native_name:s.native_name,videoname:s.videoname,filename:s.filename,
subtype:s.subtype,lang:s.lang,release_site:s.release_site,
filelist:asArray(s.filelist).map(f=>({f:f.f||f.name}))
}));
if(items.length&&JSON.stringify(items).length<150000)await memoPut(k,{q,until:Date.now()+1800000,items});
return items;
}
let subs=await requestTerm(terms[0]);
if(terms[1]&&!subs.some(x=>titleMatch([x.native_name,x.filename,x.videoname].join(' '),m)&&episodeOK(x.filename,m)))subs=subs.concat(await requestTerm(terms[1]).catch(()=>[]));
return subs.map(s=>{
let files=asArray(s.filelist);
let fname=str(s.filename);
let hasSubInList=files.some(f=>/\.(ass|ssa|srt|vtt)$/i.test(str(f.f||f.name)));
let isUnsupportedPkg=/\.(rar|7z)$/i.test(fname);
let penalty=isUnsupportedPkg?(hasSubInList?15:80):0;
return make('ASSRT',s.id,s.native_name||s.videoname,[s.videoname,fname,s.subtype,s.lang&&s.lang.desc,Object.keys(s.lang&&s.lang.langlist||{}).filter(k=>s.lang.langlist[k]===true).join(' '),s.release_site,files.map(f=>f.f||f.name).join(' ')].filter(Boolean).join(' '),{_penalty:penalty});
});
},
async resolve(p,item,m){
const v=str(item.id);
if(!/^\d+$/.test(v))throw Error('Invalid ID');
let d=await json('GET',ASSRT_API+'/sub/detail?'+query({id:v}),assrtHeaders(p));
if(d.status&&d.status!==0)throw Error('ASSRT API error: '+d.status);
let s=d.sub&&d.sub.subs&&d.sub.subs[0];
if(!s)throw Error('No file');
let f=bestFile(s.filelist||[],m);
if(f&&f.url)return {url:safeUrl(httpsUrl(f.url)),headers:{}};
if(s.url&&(!asArray(s.filelist).length||/\.zip$/i.test(s.filename))&&episodeOK(s.filename,m)&&/\.(ass|ssa|srt|vtt|zip)$/i.test(s.filename||''))return {url:safeUrl(httpsUrl(s.url)),headers:{}};
throw Error('No supported subtitle file');
}
});

/* ===== src/providers/opensubtitles.js ===== */
// providers/opensubtitles.js — OpenSubtitles 适配器（官方 REST API，Api-Key 认证；复用 0.3.0 已验证实现）
// 搜索：GET /api/v1/subtitles（支持 imdb/tmdb/季集参数）
// 取链：POST /api/v1/download 二次换链；F08a 源端格式选择——按候选原格式传 file_format（vtt/srt），
//       若源端拒绝带格式的请求则自动退回不带格式重试一次。
const OS_API='https://api.opensubtitles.com/api/v1';
function osHeaders(p){return {'Api-Key':cfg(p,'openSubtitlesKey'),'User-Agent':'SubtitleUltimate/1.0','Content-Type':'application/json',Accept:'application/json'};}
registerProvider({
name:'OpenSubtitles',
keyParam:'openSubtitlesKey',
enableParam:'openSubtitlesEnabled',
async search(p,m){
let q={languages:'zh-cn,zh-tw,ze,zh,en',type:m.type==='tv'?'episode':'movie'};
if(m.type==='tv'){
q.season_number=m.season;
q.episode_number=m.episode;
}
if(m.imdb)q.imdb_id=m.imdb;
else if(m.tmdb)q.tmdb_id=m.tmdb;
else{
q.query=m.original||m.title;
if(m.type==='movie')q.year=m.year;
}
let d=await json('GET',OS_API+'/subtitles?'+query(q),osHeaders(p));
return (d.data||[]).flatMap(s=>{
let a=s.attributes||{};
let langLabel=str(a.language).toLowerCase()==='ze'?'中英双语 ze':a.language;
let hint=str(a.language).toLowerCase()==='zh-cn'?'zh-CN':str(a.language).toLowerCase()==='zh-tw'?'zh-TW':'';
return (a.files||[]).map(f=>make('OpenSubtitles',f.file_id,f.file_name||a.release,[a.release,langLabel,a.hearing_impaired?'HI':''].join(' '),{
popularity:Number(a.download_count)||0,
hi:!!a.hearing_impaired,
langHint:hint
}));
});
},
async resolve(p,item,m){
const v=str(item.id);
if(!/^\d+$/.test(v))throw Error('Invalid ID');
let fmt=/\.vtt$/i.test(item.name)?'vtt':'srt';
try{
let d=await json('POST',OS_API+'/download',osHeaders(p),{file_id:Number(v),file_format:fmt});
return {url:safeUrl(d.link),headers:{}};
}catch(e){
diag('os-download-format-fallback',{file:fmt,error:str(e&&e.message||e)});
let d=await json('POST',OS_API+'/download',osHeaders(p),{file_id:Number(v)});
return {url:safeUrl(d.link),headers:{}};
}
}
});

/* ===== src/providers/subdl.js ===== */
// providers/subdl.js — SubDL 适配器（官方 API，api_key 参数认证；复用 0.3.0 已验证实现）
// F08a 源端免包化：搜索固定带 unpack=1，优先使用源端拆包后的单文件直链（unpack_files），
// 拆包结果缺失时才回退到整包链接（与 0.3.0 行为一致）。
const SUBDL_API='https://api.subdl.com/api/v1/subtitles';
function dlUrl(u){
u=str(u).trim();
if(u.startsWith('/subtitle/'))return 'https://dl.subdl.com'+u;
if(/^https:\/\/dl\.subdl\.com\/subtitle\//i.test(u))return u;
throw Error('Unexpected SubDL URL');
}
function tryDlUrl(u){try{return dlUrl(u);}catch(e){return null;}}
registerProvider({
name:'SubDL',
keyParam:'subdlKey',
enableParam:'subdlEnabled',
async search(p,m){
let q={api_key:cfg(p,'subdlKey'),type:m.type,languages:'ZH,EN',subs_per_page:30,unpack:1};
if(m.type==='tv'){
q.season_number=m.season;
q.episode_number=m.episode;
}
if(m.imdb)q.imdb_id='tt'+m.imdb;
else if(m.tmdb)q.tmdb_id=m.tmdb;
else{
q.film_name=m.original||m.title;
if(m.type==='movie')q.year=m.year;
}
let d=await json('GET',SUBDL_API+'?'+query(q));
if(d.status===false){
let err=str(d.error);
if(/can'?t find|not found/i.test(err))return [];
throw Error('SubDL API error'+(err?': '+err:''));
}
return (d.subtitles||[]).flatMap(s=>{
let fs=s.unpack_files||[];
if(fs.length){
return fs.map(f=>{
let u=tryDlUrl(f.url);
return u?make('SubDL',u,f.name||s.name,[f.release_name||s.release_name,f.language||s.language,f.format].join(' ')):null;
}).filter(Boolean);
}
let u=tryDlUrl(s.url);
return u?[make('SubDL',u,s.name||s.release_name,[s.release_name,s.language].join(' '))]:[];
});
},
async resolve(p,item,m){
return {url:dlUrl(item.id),headers:{}};
}
});

/* ===== src/providers/subsource.js ===== */
// providers/subsource.js — SubSource 适配器（新增；官方 REST API v1，X-API-Key 头认证）
// 接口形态依据 2026-12-15 调研实查（见 docs/调研-字幕源与硬约束-2026-12-15.md）：
// 影片定位：GET /api/v1/movies/search?searchType=imdb&imdb=<ttID>[&season=N]
// 无 IMDb 时回退 searchType=text&q=<小写标题>[&season=N]（该源不支持 TMDB ID 搜索）
// 字幕列表：GET /api/v1/subtitles?movieId=<id>&language=<逗号分隔语言名>&limit=100&page=N
// 剧集可加 seasonNumber/episodeNumber；语言名用源端命名（chinese_simplified 等）
// 下载：GET /api/v1/subtitles/{subtitleId}/download（需同一 X-API-Key 头）
// Jimmy 尚无 SubSource Key，本适配器未经真实 Key 端到端验证；接入前须自备验收片目
// （调研另记：2026-12 有用户报告持 Key 搜索恒 0 结果的未结 Issue，上线后需复核）。
// 该源下载返回 ZIP/RAR 归档而非单文件，归档解包不在本阶段（F08a）范围内；
// 本适配器按官方形态返回其下载端点 URL 并附认证头，Rex 端能否直接使用归档链接未验证。
const SUBSOURCE_API='https://api.subsource.net/api/v1';
const SUBSOURCE_LANGS='chinese_simplified,chinese_traditional,chinese,english';
function subSourceHeaders(p){return {'X-API-Key':cfg(p,'subSourceKey'),Accept:'application/json','User-Agent':'SubtitleUltimate/1.0'};}
function subSourceLangHint(code){
const c=str(code).toLowerCase();
if(c==='chinese_simplified')return 'zh-CN';
if(c==='chinese_traditional')return 'zh-TW';
if(c==='chinese')return 'zh-CN';
return '';
}
registerProvider({
name:'SubSource',
keyParam:'subSourceKey',
enableParam:'subSourceEnabled',
async search(p,m){
let entries=null;
if(m.imdb){
let d=await json('GET',SUBSOURCE_API+'/movies/search?'+query({searchType:'imdb',imdb:'tt'+m.imdb}),subSourceHeaders(p));
if(d&&d.success===false)throw Error('SubSource API error');
entries=asArray(d&&d.data);
}else if(m.title){
let q={searchType:'text',q:(m.original||m.title).toLowerCase()};
if(m.type==='tv'&&m.season!=null)q.season=m.season;
let d=await json('GET',SUBSOURCE_API+'/movies/search?'+query(q),subSourceHeaders(p));
if(d&&d.success===false)throw Error('SubSource API error');
entries=asArray(d&&d.data);
}
if(!entries||!entries.length)return [];
let entry=entries[0];
if(m.type==='tv'&&m.season!=null){
let bySeason=entries.find(e=>Number(e.season)===m.season);
if(bySeason)entry=bySeason;
}
const movieId=entry.movieId!=null?entry.movieId:entry.id;
if(movieId==null)return [];
let out=[];
for(let page=1;page<=2;page++){
let q={movieId,language:SUBSOURCE_LANGS,limit:100,page};
if(m.type==='tv'){
if(m.season!=null)q.seasonNumber=m.season;
if(m.episode!=null)q.episodeNumber=m.episode;
}
let d=await json('GET',SUBSOURCE_API+'/subtitles?'+query(q),subSourceHeaders(p));
if(!d||d.success===false)break;
let items=asArray(d.data);
for(const s of items){
let rel=Array.isArray(s.releaseInfo)?s.releaseInfo.join(' '):str(s.releaseInfo);
let name=rel||('SubSource '+str(s.subtitleId));
out.push(make('SubSource',s.subtitleId,name,[rel,str(s.language),s.hearingImpaired?'HI':''].filter(Boolean).join(' '),{
popularity:Number(s.downloads)||0,
hi:!!s.hearingImpaired,
langHint:subSourceLangHint(s.language)
}));
}
let pages=d.pagination&&Number(d.pagination.pages);
if(!pages||page>=pages)break;
}
return out;
},
async resolve(p,item,m){
const v=str(item.id);
if(!/^[\w-]+$/.test(v))throw Error('Invalid ID');
// 官方下载端点（归档形态，见文件头 F08b 提示）；认证头随轨道下发，供 App 拉取时携带
return {url:SUBSOURCE_API+'/subtitles/'+encodeURIComponent(v)+'/download',headers:{'X-API-Key':cfg(p,'subSourceKey')}};
}
});

/* ===== src/core/engine.js ===== */
// core/engine.js — Rex 官方协议适配层＋调度引擎：
// loadSubtitle 是唯一入口（F01）。流程：上下文归一化 → 多源并行搜索（F02，单源 8 秒超时护栏）
// → 故障隔离（一源抛错只丢弃该源，F09）→ 相关性过滤 → 评分排序（F11）→ 指纹去重（F12）
// → 按排名逐条取链直出（F06），失败跳过尝试下一个候选 → 返回标准字幕数组。
const SOURCE_TIMEOUT_MS=8000;
function usableProviders(p){return PROVIDERS.filter(pr=>providerUsable(pr,p));}
function contextSignature(m,usable){
return [m.type,m.tmdb,m.imdb,m.title,m.season,m.episode,m.year,usable.map(x=>x.name).join('+')].join('|');
}
async function rawSearch(p,m){
if(!m.title&&!m.imdb&&!m.tmdb)return [];
const usable=usableProviders(p);
const sig=contextSignature(m,usable);
const cacheKey='su.cache.'+smallHash(sig);
if(!p.refresh){
const hit=await memoGet(cacheKey);
if(hit&&hit.sig===sig&&hit.until>Date.now()&&Array.isArray(hit.items)){
diag('cache-hit',{key:cacheKey,count:hit.items.length});
return hit.items;
}
}
let settled=await Promise.all(usable.map(async pr=>{
const t0=Date.now();
try{
let r=await withTimeout(pr.search(p,m),SOURCE_TIMEOUT_MS);
diag('provider-ok',{source:pr.name,count:r.length,ms:Date.now()-t0});
return r;
}catch(e){
diag('provider-fail',{source:pr.name,error:str(e&&e.message||e),ms:Date.now()-t0});
return [];
}
}));
let seenId=new Set();
let scored=settled.flat().filter(x=>relevant(x,m))
.map(x=>{
let base=rank(x.name+' '+x.description,m,x);
let score=base<0?-1:Math.max(0,base-(x._penalty||0));
let item=Object.assign({},x,{score});
delete item._penalty;
return item;
})
.filter(x=>{
if(x.score<0)return false;
let k=x.source+':'+x.id;
if(seenId.has(k))return false;
seenId.add(k);
return true;
})
.sort((a,b)=>b.score-a.score||a.source.localeCompare(b.source));
// 指纹去重（F12）：排序后同指纹只保留最高分的一条
let seenFp=new Set();
let out=scored.filter(x=>{
let fp=fingerprint(x);
if(seenFp.has(fp))return false;
seenFp.add(fp);
return true;
}).slice(0,60);
if(out.length&&JSON.stringify(out).length<150000){
await memoPut(cacheKey,{sig,until:Date.now()+1800000,items:candidateSnapshot(out)});
}
return out;
}
async function resolveCandidate(p,item,m){
const pr=PROVIDERS.find(x=>x.name===item.source);
if(!pr)throw Error('Unknown provider: '+item.source);
return pr.resolve(p,item,m);
}
// 唯一字幕入口：App 在播放时以播放上下文调用（guide {#playback}）。
async function loadSubtitle(p={}){
diagSet(p);
const m=info(p);
diag('context',{title:m.title,tmdb:m.tmdb,imdb:m.imdb,season:m.season,episode:m.episode,type:m.type});
if(!m.title&&!m.imdb&&!m.tmdb)throw Error('缺少影片信息，无法搜索字幕');
if(!usableProviders(p).length)throw Error('未配置可用的字幕源：请在模块参数中填写至少一个 API Key（射手网 / OpenSubtitles / SubDL / SubSource），并确认对应字幕源开关为开启');
const candidates=await rawSearch(p,m);
summaryLog('candidates: '+candidates.length);
diag('candidates',{list:candidates.slice(0,12).map(x=>({source:x.source,name:x.name,score:x.score}))});
if(!candidates.length)throw Error('未找到可用字幕');
const MAX_TRACKS=10, MAX_TRIES=12;
const out=[], seenUrl=new Set();
let tried=0;
for(const item of candidates){
if(out.length>=MAX_TRACKS||tried>=MAX_TRIES)break;
tried++;
try{
const r=await withTimeout(resolveCandidate(p,item,m),SOURCE_TIMEOUT_MS);
const url=r&&r.url?safeUrl(r.url):'';
if(!url||seenUrl.has(url))continue;
seenUrl.add(url);
out.push({
url,
title:item.source+' · '+item.name,
lang:langCode(item),
customHeaders:(r&&r.headers)||{}
});
}catch(e){
diag('resolve-skip',{source:item.source,name:item.name,error:str(e&&e.message||e)});
}
}
summaryLog('resolved: '+out.length+' / tried '+tried);
if(!out.length)throw Error('找到字幕候选但链接获取全部失败，请稍后重试');
return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports={WidgetMetadata,loadSubtitle};
