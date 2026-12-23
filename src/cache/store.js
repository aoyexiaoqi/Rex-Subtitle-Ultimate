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
