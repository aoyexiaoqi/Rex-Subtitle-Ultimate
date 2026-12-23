#!/usr/bin/env node
// 本地调试运行器（非官方验收工具）：用夹具回放 stub 掉 Widget，直接 require 成品的 module.exports，
// 打印 console 日志与每一步请求，便于定位问题。官方验收仍以 scripts/run-module.mjs 为准。
// 用法：node tests/debug-run.mjs <dist文件> <夹具json> <params-json>
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const [, , distPath, fixturePath, paramsJson] = process.argv;
const fixtures = JSON.parse(readFileSync(fixturePath, 'utf8'));
const store = new Map();
globalThis.Widget = {
  storage: {
    get: k => (store.has(k) ? store.get(k) : null),
    set: (k, v) => store.set(k, v),
    remove: k => store.delete(k),
  },
  http: {
    async get(url, opts) { return request('GET', url, null); },
    async post(url, body, opts) { return request('POST', url, body); },
  },
};
async function request(method, url, body) {
  const found = fixtures.find(f => {
    if (f.method !== 'request') return false;
    const m = f.match || {};
    if (m.url !== undefined && m.url !== url) return false;
    if (m.body !== undefined && m.body !== body) return false;
    return true;
  });
  if (!found) throw new Error('UNMATCHED ' + method + ' ' + url + (body ? ' body=' + body : ''));
  if (found.error) throw new Error(found.error);
  return JSON.parse(JSON.stringify(found.response));
}
const require = createRequire(import.meta.url);
const mod = require(distPath.startsWith('/') ? distPath : process.cwd() + '/' + distPath);
try {
  const out = await mod.loadSubtitle(JSON.parse(paramsJson));
  console.log('RESULT tracks=' + out.length);
  for (const t of out) console.log(' -', t.lang, '|', t.title, '|', t.url.slice(0, 90));
} catch (e) {
  console.log('THREW:', e.message);
}
