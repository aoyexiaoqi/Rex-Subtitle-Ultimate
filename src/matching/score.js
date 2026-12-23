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
