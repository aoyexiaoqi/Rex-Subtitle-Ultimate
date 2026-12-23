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
