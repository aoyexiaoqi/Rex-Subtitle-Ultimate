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
