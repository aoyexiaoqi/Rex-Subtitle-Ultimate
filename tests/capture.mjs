#!/usr/bin/env node
// 测试夹具抓取脚本：用真实 Key（从旧版个人文件 PERSONAL_DEFAULTS 读取，仅在进程内使用）
// 经本机出口代理从各源抓取真实响应，生成官方 run-module.mjs 的 offline 夹具。
// 夹具按「假 Key 请求」登记（run-module 以 --params 注入假 Key 运行干净版），
// 写盘前把响应文本中出现的真实 Key 全部替换为假 Key——夹具文件里不出现任何真实 Key 值。
// 用法：node tests/capture.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FAKE = { assrtToken: 'FX_ASSRT_TOKEN', openSubtitlesKey: 'FX_OPENSUBTITLES_KEY', subdlKey: 'FX_SUBDL_KEY', subSourceKey: 'FX_SUBSOURCE_KEY' };

const old = readFileSync(join(process.env.HOME, 'workspace/rex-subtitle-hub/rex-subtitle-hub-0.3.0.js'), 'utf8');
const pd = old.match(/PERSONAL_DEFAULTS = Object\.freeze\(\{([\s\S]*?)\}\)/)[1];
const REAL = {};
for (const k of Object.keys(FAKE)) {
  const m = pd.match(new RegExp('"' + k + '": "([^"]*)"'));
  REAL[k] = m ? m[1] : '';
}
if (!REAL.assrtToken || !REAL.openSubtitlesKey || !REAL.subdlKey) throw new Error('真实 Key 读取不完整');

function query(o) { return Object.keys(o).filter(k => o[k] !== '' && o[k] != null).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&'); }
function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"'); }
function curl(url, { headers = {}, body = null, follow = false } = {}) {
  let cfg = 'url = "' + esc(url) + '"\n';
  if (follow) cfg += 'location = true\n';
  for (const [k, v] of Object.entries(headers)) cfg += 'header = "' + esc(k + ': ' + v) + '"\n';
  if (body != null) { cfg += 'request = "POST"\ndata = "' + esc(body) + '"\n'; }
  cfg += 'write-out = "\\n%{http_code}"\n';
  const out = execFileSync('curl', ['-sS', '--max-time', '40', '-K', '-'], { input: cfg, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const nl = out.lastIndexOf('\n');
  const status = Number(out.slice(nl + 1));
  const text = out.slice(0, nl);
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status, data };
}

const ASSRT = 'https://api.assrt.net/v1', OS = 'https://api.opensubtitles.com/api/v1', DL = 'https://api.subdl.com/api/v1/subtitles';
const notes = [];
function entry(url, resp, extraMatch) {
  const e = { method: 'request', match: Object.assign({ url }, extraMatch || {}), response: { data: resp.data, statusCode: resp.status } };
  return e;
}

function captureCase(name, plan) {
  const fixtures = [];
  // ASSRT search + details
  const aUrlReal = ASSRT + '/sub/search?' + query({ q: plan.assrtQ, cnt: 15, filelist: 1 });
  const aSearch = curl(aUrlReal, { headers: { Authorization: 'Bearer ' + REAL.assrtToken, Accept: 'application/json' } });
  if (aSearch.status !== 200) { notes.push(name + ': ASSRT search HTTP ' + aSearch.status + '（未录入）'); }
  else {
    fixtures.push(entry(aUrlReal, aSearch));
    const subsRaw = (aSearch.data && aSearch.data.sub && aSearch.data.sub.subs) || [];
    const subs = Array.isArray(subsRaw) ? subsRaw : Object.values(subsRaw).filter(x => x && typeof x === 'object');
    for (const s of subs) {
      const dUrl = ASSRT + '/sub/detail?' + query({ id: s.id });
      const det = curl(dUrl, { headers: { Authorization: 'Bearer ' + REAL.assrtToken, Accept: 'application/json' } });
      if (det.status === 200) fixtures.push(entry(dUrl, det)); else notes.push(name + ': ASSRT detail ' + s.id + ' HTTP ' + det.status);
    }
  }
  // OpenSubtitles search + downloads
  const osUrl = OS + '/subtitles?' + query(plan.osQuery);
  // OS 搜索端点会 301 到「查询参数按字母序」的同路径地址（边缘层规范化），抓取时跟随重定向取最终响应
  const osSearch = curl(osUrl, { headers: { 'Api-Key': REAL.openSubtitlesKey, 'User-Agent': 'SubtitleUltimate/1.0', 'Content-Type': 'application/json', Accept: 'application/json' }, follow: true });
  if (osSearch.status !== 200) { notes.push(name + ': OS search HTTP ' + osSearch.status + '（未录入）'); }
  else {
    fixtures.push(entry(osUrl, osSearch));
    const files = [];
    for (const s of (osSearch.data.data || [])) for (const f of ((s.attributes || {}).files || [])) files.push(f);
    for (const f of files) {
      const fmt = /\.vtt$/i.test(f.file_name || '') ? 'vtt' : 'srt';
      const bodyFmt = JSON.stringify({ file_id: Number(f.file_id), file_format: fmt });
      const dFmt = curl(OS + '/download', { headers: { 'Api-Key': REAL.openSubtitlesKey, 'User-Agent': 'SubtitleUltimate/1.0', 'Content-Type': 'application/json', Accept: 'application/json' }, body: bodyFmt, follow: true });
      if (dFmt.status >= 200 && dFmt.status < 300) fixtures.push(entry(OS + '/download', dFmt, { data: bodyFmt }));
      else notes.push(name + ': OS download file_id=' + f.file_id + ' 带 file_format=' + fmt + ' 返回 HTTP ' + dFmt.status + '（夹具不录入该变体，回放时模块将走无格式回退路径）');
      const bodyPlain = JSON.stringify({ file_id: Number(f.file_id) });
      const dPlain = curl(OS + '/download', { headers: { 'Api-Key': REAL.openSubtitlesKey, 'User-Agent': 'SubtitleUltimate/1.0', 'Content-Type': 'application/json', Accept: 'application/json' }, body: bodyPlain, follow: true });
      if (dPlain.status >= 200 && dPlain.status < 300) fixtures.push(entry(OS + '/download', dPlain, { data: bodyPlain }));
      else notes.push(name + ': OS download file_id=' + f.file_id + ' 无格式返回 HTTP ' + dPlain.status);
    }
  }
  // SubDL search（真实抓取用真 Key，夹具登记为假 Key URL）
  const dlUrlReal = DL + '?' + query(Object.assign({ api_key: REAL.subdlKey }, plan.dlQuery));
  const dlUrlFake = DL + '?' + query(Object.assign({ api_key: FAKE.subdlKey }, plan.dlQuery));
  const dlSearch = curl(dlUrlReal);
  if (dlSearch.status !== 200) { notes.push(name + ': SubDL search HTTP ' + dlSearch.status + '（未录入）'); }
  else fixtures.push(entry(dlUrlFake, dlSearch));
  return fixtures;
}

const caseA = captureCase('signal', {
  assrtQ: '信号',
  osQuery: { languages: 'zh-cn,zh-tw,ze,zh,en', type: 'episode', season_number: 2, episode_number: 4, tmdb_id: '64840' },
  dlQuery: { type: 'tv', languages: 'ZH,EN', subs_per_page: 30, unpack: 1, season_number: 2, episode_number: 4, tmdb_id: '64840' },
});
const caseB = captureCase('movie97', {
  assrtQ: '97家有囍事 1997',
  osQuery: { languages: 'zh-cn,zh-tw,ze,zh,en', type: 'movie', imdb_id: '0118591' },
  dlQuery: { type: 'movie', languages: 'ZH,EN', subs_per_page: 30, unpack: 1, imdb_id: 'tt0118591' },
});

function sanitizeAndWrite(file, fixtures) {
  let text = JSON.stringify(fixtures, null, 1);
  for (const k of Object.keys(FAKE)) if (REAL[k]) text = text.split(REAL[k]).join(FAKE[k]);
  for (const k of Object.keys(FAKE)) if (REAL[k] && text.includes(REAL[k])) throw new Error('sanitize 失败：' + file + ' 仍含 ' + k);
  writeFileSync(join(here, file), text);
  console.log('wrote', file, fixtures.length, 'entries');
}
sanitizeAndWrite('fixtures-signal-s02e04.json', caseA);
sanitizeAndWrite('fixtures-97movie.json', caseB);

// 故障隔离夹具：以信号用例为底，ASSRT 搜索改为 401 报错、SubSource 影片定位改为 401 报错
const fault = JSON.parse(JSON.stringify(caseA));
let faultText = JSON.stringify(fault);
for (const k of Object.keys(FAKE)) if (REAL[k]) faultText = faultText.split(REAL[k]).join(FAKE[k]);
const faultArr = JSON.parse(faultText);
const assrtSearchUrl = ASSRT + '/sub/search?' + query({ q: '信号', cnt: 15, filelist: 1 });
const idx = faultArr.findIndex(e => e.match && e.match.url === assrtSearchUrl);
if (idx >= 0) faultArr[idx] = { method: 'request', match: { url: assrtSearchUrl }, error: 'HTTP 401: unauthorized' };
const ssUrl = 'https://api.subsource.net/api/v1/movies/search?' + query({ searchType: 'text', q: '信号', season: 2 });
faultArr.push({ method: 'request', match: { url: ssUrl }, error: 'HTTP 401: unauthorized' });
writeFileSync(join(here, 'fixtures-fault-isolation.json'), JSON.stringify(faultArr, null, 1));
console.log('wrote fixtures-fault-isolation.json', faultArr.length, 'entries');
for (const n of notes) console.log('NOTE:', n);
