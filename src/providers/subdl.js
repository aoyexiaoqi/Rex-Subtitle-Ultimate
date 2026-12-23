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
