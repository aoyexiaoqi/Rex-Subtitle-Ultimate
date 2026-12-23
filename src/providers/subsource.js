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
