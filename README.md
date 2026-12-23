# Subtitle Ultimate

Rex 原生聚合字幕模块：在播放时由 App 以播放上下文调用唯一的 `loadSubtitle` 入口，
模块内完成多源并行搜索、评分排序与逐条取链，直接返回标准字幕数组
`[{ url, title, lang, customHeaders }]`。

- 模块 id：`rex.subtitle.ultimate`（与旧模块 `rex.subtitle.hub` 并存、互不影响）
- 版本：1.0.0
- 成品：`dist/SubtitleUltimate.js`（单文件，JS 直链导入 Rex）

## 字幕源（1.0.0）

| 源 | 接口 | 认证 | 状态 |
|---|---|---|---|
| 射手网 ASSRT | 官方 API | Token | 已验证（夹具回放） |
| OpenSubtitles | 官方 REST API | Api-Key | 已验证（夹具回放） |
| SubDL | 官方 API | api_key | 已验证（夹具回放） |
| SubSource | 官方 API v1 | X-API-Key | 已实现，**未实测**（暂无 Key）；下载为 ZIP/RAR 归档形态，见报告 F08 说明 |

未接入：Gestdown/Subvault（仅剧集、无中文实测结果，不符合中文字幕优先目标）、
SubHD（无官方 API，且其 robots 规则禁止自动抓取下载路径，按修订口径彻底移除）。

## 验证状态（2026-12-15，本地构建与测试记录）

**已验证**

- 官方校验零问题：官方 `validate.mjs` 对 1.0.0 成品输出 `issues: []`、退出码 0（2026-12-15）。
- 官方 `run-module.mjs` 离线模式以四源真实响应夹具（2026-12-15 晚抓取、已脱敏）回放通过：
  《信号》S02E04 返回 3 条、《97家有囍事》返回 10 条、故障隔离用例（两源构造 401）其余源照常返回 2 条，
  均为 `issues: []`；零 Key 时抛出可读配置错误、不崩溃。逐项证据见
  `docs/SubtitleUltimate-1.0-构建与测试报告.md`。

**未验证（不得视为已可用）**

- **live 模式未验证**：官方测试脚本的 live 模式受本机沙箱出口限制（DNS 假 IP 段被代理拒绝）未能跑通；
  联网真实性目前仅由真实响应夹具回放覆盖。
- **SubSource 带 Key 全链路未验证**：尚无该源 Key，适配器按官方 API v1 文档形态实现，
  带 Key 的搜索/取链未端到端实测；其下载为 ZIP/RAR 归档，Rex 端能否直接使用亦未验证。
- **Rex 实机播放未验证**：1.0.0 尚未在 Rex App 内导入并实际播放验证；无真实客户端播放证据前，
  不标记实机验收通过。

## 参数

四个字幕源各有独立的 Key 参数与启停开关（F10/F16），外加诊断日志开关（F18，开启后
console 输出结构化 `[SU] {...}` 事件日志；关闭时仅保留两行汇总）。Key 只保存在
Rex 模块参数中，公开仓库与成品干净版不含任何 Key。

## 构建

源码模块化组织在 `src/`（providers / core / matching / cache / utils），成品由构建脚本拼接：

```bash
node build.mjs             # → dist/SubtitleUltimate.js（干净版）
node build.mjs --personal  # 另生成个人版（注入本机已有 Key，权限 600，禁止入库）
```

## 测试

见 `tests/README.md`。验收口径：官方 validate 零 issues；官方 run-module 以真实响应夹具
回放通过；无真实客户端播放证据前不标记实机验收通过。

## 功能与限制

已实现 F01–F07、F08a（源端免包化）、F09–F18 中的本阶段项；逐项状态见
`docs/SubtitleUltimate-1.0-构建与测试报告.md`。
未做：F08b 后端解包、F19 翻译、F21 Whisper（可选后端扩展，本阶段不做）、F20 时间轴校准（不可行，不做）。
README.md
