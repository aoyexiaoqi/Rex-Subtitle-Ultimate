// core/http.js — 网络层：只用 Widget.http；非 2xx 由宿主直接抛异常，容错靠调用方 try/catch。
async function http(method,url,headers,body){
let h=headers||{};
if(method==='GET'){
let r=await Widget.http.get(url,{headers:h});
return r.data;
}
let payload=body;
if(payload!=null&&typeof payload==='object'&&/application\/json/i.test(h['Content-Type']||h['content-type']||'')){
payload=JSON.stringify(payload);
}
let r=await Widget.http.post(url,payload,{headers:h});
return r.data;
}
async function json(method,url,headers,body){
let d=await http(method,url,headers,body);
return typeof d==='string'?JSON.parse(d):d;
}
// 单源超时护栏（F02）：宿主无 setTimeout 时退化为直接等待原 Promise
function withTimeout(promise,ms){
if(typeof setTimeout!=='function'||typeof clearTimeout!=='function')return promise;
let timer;
let p=typeof promise.finally==='function'?promise.finally(()=>clearTimeout(timer)):promise;
return Promise.race([
p,
new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('Timeout after '+ms+'ms')),ms);})
]);
}
function safeUrl(u){u=str(u).trim();if(/^\/\//.test(u))u='https:'+u;if(!/^https:\/\//i.test(u))throw Error('仅支持 HTTPS 下载');return u;}
function httpsUrl(u){u=str(u).trim();if(/^\/\//.test(u))return 'https:'+u;return u.replace(/^http:\/\//i,'https://');}
