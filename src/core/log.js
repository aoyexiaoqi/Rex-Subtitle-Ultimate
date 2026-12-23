// core/log.js — 诊断日志（F18）：结构化 console 输出，由模块参数 diagnostics 开关。
// 关闭时只保留两行汇总日志（候选数 / 成功取链数），与 0.3.0 行为一致。
let DIAG=false;
function diagSet(p){DIAG=str(p&&p.diagnostics)==='yes';}
function diag(event,data){
if(!DIAG)return;
try{console.log('[SU] '+JSON.stringify(Object.assign({ev:event},data||{})));}catch(_){console.log('[SU] '+event);}
}
function summaryLog(msg){console.log('[SubtitleUltimate] '+msg);}
