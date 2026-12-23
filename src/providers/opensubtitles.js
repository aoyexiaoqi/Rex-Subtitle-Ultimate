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
