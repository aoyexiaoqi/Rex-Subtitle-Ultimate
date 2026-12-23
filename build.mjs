#!/usr/bin/env node
// Subtitle Ultimate 构建脚本：把 src/ 下的模块化片段按固定顺序拼接为 Rex 单文件模块。
//   node build.mjs            → dist/SubtitleUltimate.js（干净版，Key 参数默认值全空）
//   node build.mjs --personal → 同时生成 dist/SubtitleUltimate-personal.js（个人版）
// 个人版的三个 Key 从旧版个人文件 rex-subtitle-hub-0.3.0.js 的 PERSONAL_DEFAULTS 读取并注入，
// 全程不打印 Key 值；生成后做泄漏自检（干净版不得包含任一 Key 值）。个人版不得进任何 git 仓库。
import { readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const FRAGMENTS = [
  'src/metadata.js',
  'src/utils/text.js',
  'src/core/log.js',
  'src/core/http.js',
  'src/cache/store.js',
  'src/core/context.js',
  'src/matching/score.js',
  'src/providers/base.js',
  'src/providers/assrt.js',
  'src/providers/opensubtitles.js',
  'src/providers/subdl.js',
  'src/providers/subsource.js',
  'src/core/engine.js',
];

const HEADER = '// Subtitle Ultimate 1.0.0 — Rex 原生聚合字幕模块（单文件构建产物，请勿直接编辑；源码在 src/，由 build.mjs 拼接）\n';
let body = HEADER;
for (const f of FRAGMENTS) {
  body += '\n/* ===== ' + f + ' ===== */\n' + readFileSync(join(root, f), 'utf8').replace(/\s+$/, '') + '\n';
}

const cleanPath = join(root, 'dist', 'SubtitleUltimate.js');
writeFileSync(cleanPath, body);
console.log('built', cleanPath, body.length, 'bytes');

if (process.argv.includes('--personal')) {
  const oldPath = join(process.env.HOME, 'workspace/rex-subtitle-hub/rex-subtitle-hub-0.3.0.js');
  const old = readFileSync(oldPath, 'utf8');
  const pd = old.match(/PERSONAL_DEFAULTS = Object\.freeze\(\{([\s\S]*?)\}\)/);
  if (!pd) throw new Error('旧版个人文件中未找到 PERSONAL_DEFAULTS');
  const keys = {};
  for (const k of ['assrtToken', 'openSubtitlesKey', 'subdlKey']) {
    const m = pd[1].match(new RegExp('"' + k + '": "([^"]*)"'));
    if (!m || !m[1]) throw new Error('旧版个人文件缺少 ' + k);
    keys[k] = m[1];
  }
  let personal = body;
  for (const [k, v] of Object.entries(keys)) {
    const needle = '"' + k + '": ""';
    if (!personal.includes(needle)) throw new Error('成品中未找到待注入的空默认值：' + k);
    personal = personal.replace(needle, '"' + k + '": "' + v + '"');
  }
  // 泄漏自检：干净版不得包含任一 Key 值；个人版必须包含全部三个
  for (const [k, v] of Object.entries(keys)) {
    if (body.includes(v)) throw new Error('泄漏自检失败：干净版包含 ' + k + ' 的值');
    if (!personal.includes(v)) throw new Error('注入自检失败：个人版缺少 ' + k);
    console.log(k, 'injected, len=' + v.length);
  }
  const personalPath = join(root, 'dist', 'SubtitleUltimate-personal.js');
  writeFileSync(personalPath, personal);
  chmodSync(personalPath, 0o600);
  console.log('built', personalPath, personal.length, 'bytes (mode 600, DO NOT COMMIT)');
}
