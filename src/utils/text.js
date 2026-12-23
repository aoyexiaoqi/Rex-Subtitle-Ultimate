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
