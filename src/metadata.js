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
