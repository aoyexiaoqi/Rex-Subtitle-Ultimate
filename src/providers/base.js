// providers/base.js — 字幕源调度层（架构形态借鉴 SubSense 的 BaseProvider/ProviderManager，MIT，见 THIRD_PARTY_NOTICES.md）：
// 每个适配器是一个普通对象：
//   {
//     name: 'ASSRT',                 // 展示名（与候选 source 字段一致）
//     keyParam: 'assrtToken',        // 该源的 Key 参数名（F10 独立配置）
//     enableParam: 'assrtEnabled',   // 该源的启停参数名（F16 独立启停）
//     usable(p): bool,               // 开关开启且 Key 非空才参与搜索
//     search(p, m): Promise<candidate[]>,   // 只搜不取链，失败抛错由引擎隔离（F09）
//     resolve(p, candidate, m): Promise<{url, headers}>  // 把候选解析成最终直链，失败抛错由引擎跳过
//   }
// 引擎只通过 PROVIDERS 注册表调度，不直接依赖任何具体源。
const PROVIDERS=[];
function registerProvider(provider){PROVIDERS.push(provider);}
function providerUsable(provider,p){
if(provider.enableParam&&str(p[provider.enableParam])==='no')return false;
if(provider.keyParam&&!cfg(p,provider.keyParam))return false;
return true;
}
