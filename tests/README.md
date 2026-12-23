# 测试说明

官方验收工具在技能 `rex-modules` 的 `scripts/` 下（validate.mjs / run-module.mjs）。
注意：run-module 的夹具参数名是 `--fixtures`（复数；SKILL.md 个别处写作 --fixture，以脚本为准）。

## 校验（两版均应为 issues: []）

```bash
SKILL=~/workspace/custom-skills/rex-modules
node $SKILL/scripts/validate.mjs dist/SubtitleUltimate.js
node $SKILL/scripts/validate.mjs dist/SubtitleUltimate-personal.js
```

## 离线回放（夹具为 2026-12-15 晚经本机代理从各源真实抓取的原始响应，已脱敏）

夹具按「假 Key」登记：运行时用 `--params` 注入同名假 Key 参数（FX_*），与夹具 URL 对齐。
夹具内不含任何真实 Key（抓取脚本写盘前强制替换并自检）。

```bash
# 用例一：《信号》S02E04（TMDB 64840）
node $SKILL/scripts/run-module.mjs dist/SubtitleUltimate.js loadSubtitle --mode offline \
  --fixtures tests/fixtures-signal-s02e04.json \
  --params '{"seriesName":"信号","title":"信号","tmdbId":"64840","season":"2","episode":"4","type":"tv","assrtToken":"FX_ASSRT_TOKEN","openSubtitlesKey":"FX_OPENSUBTITLES_KEY","subdlKey":"FX_SUBDL_KEY"}'

# 用例二：《97家有囍事》1997（TMDB 64083 / IMDb tt0118591）
node $SKILL/scripts/run-module.mjs dist/SubtitleUltimate.js loadSubtitle --mode offline \
  --fixtures tests/fixtures-97movie.json \
  --params '{"seriesName":"97家有囍事","title":"97家有囍事","tmdbId":"64083","imdbId":"tt0118591","year":"1997","type":"movie","assrtToken":"FX_ASSRT_TOKEN","openSubtitlesKey":"FX_OPENSUBTITLES_KEY","subdlKey":"FX_SUBDL_KEY"}'

# 用例三：故障隔离（ASSRT 与 SubSource 均返回 401，其余源应照常返回）
node $SKILL/scripts/run-module.mjs dist/SubtitleUltimate.js loadSubtitle --mode offline \
  --fixtures tests/fixtures-fault-isolation.json \
  --params '{"seriesName":"信号","title":"信号","tmdbId":"64840","season":"2","episode":"4","type":"tv","assrtToken":"FX_BAD_TOKEN","openSubtitlesKey":"FX_OPENSUBTITLES_KEY","subdlKey":"FX_SUBDL_KEY","subSourceKey":"FX_SUBSOURCE_KEY","diagnostics":"yes"}'

# 用例四：Key 缺失降级（干净版、无任何 Key 参数，应抛可读配置错误而非崩溃）
node $SKILL/scripts/run-module.mjs dist/SubtitleUltimate.js loadSubtitle --mode offline \
  --params '{"seriesName":"信号","title":"信号","tmdbId":"64840","season":"2","episode":"4","type":"tv"}'
```

## 夹具再抓取

```bash
node tests/capture.mjs   # 读旧版个人文件的 Key（仅进程内使用）→ curl 经代理抓真实响应 → 脱敏写盘
```

## 调试辅助

`tests/debug-run.mjs` 是本地调试运行器（stub Widget + 夹具回放，打印全部日志），仅供定位问题；
验收结论以官方 run-module.mjs 的输出为准。

## live 模式

官方 harness 的 live 模式在本机沙箱不可用（其代理拒绝非全公网 DNS 解析结果，见构建与测试报告），
联网真实性由「真实响应夹具」覆盖；App 内实机验证待导入后进行。
