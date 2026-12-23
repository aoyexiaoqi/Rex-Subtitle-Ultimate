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
