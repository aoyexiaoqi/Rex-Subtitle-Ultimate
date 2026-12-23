# Subtitle Ultimate 1.0.0 构建与测试报告（2026-12-15）

## 交付物

| 产物 | 说明 |
|---|---|
| `dist/SubtitleUltimate.js` | 干净版成品（29,397 字节构建输出）：Key 参数默认值全空，可公开分发/直链导入 |
| `dist/SubtitleUltimate-personal.js` | 个人版（权限 600）：构建时从旧版个人文件注入 Jimmy 已有三源 Key，**禁止进任何 git 仓库** |
| `src/` | 模块化源码：providers/（每源一适配器）、core/（调度/故障隔离/HTTP/上下文/日志）、matching/（评分/去重/语言）、cache/、utils/ |
| `build.mjs` | 构建脚本：按固定顺序拼接 src 片段生成单文件成品；`--personal` 生成个人版并做泄漏自检 |
| `tests/` | 夹具（今晚真实响应、已脱敏）、抓取脚本、运行说明、调试运行器 |
| `THIRD_PARTY_NOTICES.md` | 第三方借鉴与许可说明（草稿） |
| `README.md` / `CHANGELOG.md` / `LICENSE` | 仓库基础文件（MIT） |

模块身份：title「Subtitle Ultimate」、id `rex.subtitle.ultimate`、version `1.0.0`、requiredVersion `0.0.1`。
与现装 `rex.subtitle.hub`（字幕优选 0.3.0）并存、互不影响。参数共 9 项，值一律字符串：
四源 Key（assrtToken/openSubtitlesKey/subdlKey/subSourceKey）＋四源启停枚举（默认 yes）＋诊断日志开关（默认 no）。

## 架构

- 适配器层借鉴 SubSense（JS/MIT）的 BaseProvider/ProviderManager 形态：每个源是一个
  `{name, keyParam, enableParam, usable, search, resolve}` 对象，引擎只经注册表调度（`src/providers/base.js`）。
- 源接口细节参考 tokimo（MIT）providers 的端点/参数形态，用 JS 独立重写。
- 评分只借鉴维度划分（语言/版本/季集/热度/听障），权重常量自拟、净室实现，未复制 Bazarr/SubHunter（GPL）代码。
- 三源（ASSRT/OpenSubtitles/SubDL）的接口调用、季集识别与基础评分逻辑复用 0.3.0 已验证实现
  （函数级比对：cleanTitle/labels/flags/episodeOK/titleMatch/bestFile 等与 0.3.0 逐字一致；
  唯一改动是上下文层把播放上下文的 `link` 也纳入发行版本识别材料，服务 F14）。

## 本版相对 0.3.0 的改进

1. **SubHD 移除**（修订口径：无官方 API、robots 禁止其下载路径、现行页面取链已失效）。
2. **新增 SubSource 适配器**（官方 v1 API、X-API-Key；未实测，见未验证项）。
3. **评分改进**：新增下载量热度加成（对数、封顶 +8）与听障轨罚分（−30），字段取各源的
   download_count/downloads 与 hearing_impaired 标记。
4. **去重强化（F12）**：0.3.0 只有取链阶段 URL 去重；本版增加评分后「归一化标题＋语言」指纹去重。
5. **缓存推广（F15）**：ASSRT 搜索池缓存之外，新增引擎级候选缓存（上下文签名键、30 分钟 TTL、
   序列化体积守卫）；已解析的签名直链不缓存（一次性链接缓存无意义）。
6. **F08a 落地**：SubDL 固定 unpack=1、拆包单文件直链优先；OpenSubtitles 换链按候选原格式传
   file_format（vtt/srt），源端拒绝时自动退回无格式请求重试一次。
7. **可读降级**：无任何可用源（全关或全无 Key）时抛明确的配置错误，而不是笼统的「未找到」。
8. **诊断日志（F18）**：参数开启后输出结构化事件（context/provider-ok/provider-fail/cache-hit/
   candidates/resolve-skip）；关闭时保留两行汇总日志。

## 测试结果（官方脚本，证据分级）

校验：`validate.mjs` 对两版成品均输出 `issues: []`、退出码 0。

运行：`run-module.mjs --mode offline --fixtures <今晚真实响应夹具>`，夹具由 `tests/capture.mjs`
经本机出口代理从四源真实抓取（2026-12-15 晚），写盘前已把真实 Key 替换为假 Key 并自检；
运行时以 `--params` 注入同名假 Key。夹具文件不含任何真实 Key 值。

| 用例 | 结果 | 证据级别 |
|---|---|---|
| 《信号》S02E04（TMDB 64840，剧集 ID 路径） | 返回 **3 条**：ASSRT 简体 .ass（E04 精确匹配，排第一，zh-CN）、OpenSubtitles .srt、SubDL .srt；resolved 3/3，issues [] | 真实响应夹具回放 |
| 《97家有囍事》1997（TMDB 64083＋IMDb tt0118591，电影 ID 路径） | 返回 **10 条**：简体/繁体中文轨居前（OS/SubDL），其余为英文轨，lang 标注正确；resolved 10/10，issues [] | 真实响应夹具回放 |
| 故障隔离（ASSRT、SubSource 均构造 401） | 两源在诊断日志中记 provider-fail 后被隔离，OS＋SubDL 照常返回 **2 条**，issues [] | 夹具回放（错误响应为构造） |
| Key 缺失（干净版、零 Key 参数） | 抛出可读配置错误「未配置可用的字幕源：请在模块参数中填写至少一个 API Key…」，不崩溃 | 官方脚本实跑 |
| 个人版离线冒烟（无夹具） | 正常加载执行，各源失败被隔离后抛可读错误「未找到可用字幕」 | 官方脚本实跑 |

补充观察：
- OpenSubtitles 带 `file_format` 的换链请求被源端接受（夹具中该变体真实存在且回放命中），F08a 的格式选择路径已实际走通；回退路径保留。
- 本轮 ASSRT 对《97家有囍事 1997》的搜索真实返回为空（源站数据现状），该用例的 ASSRT 贡献为 0，与模块逻辑无关。
- 《信号》在 OpenSubtitles 全站仍仅 1 条非中文结果，模块如实返回并标 lang=und（同 0.3.0 结论）。

## 功能对照表（F01–F22，按 Jimmy 批准的偏差分析修订口径）

| 编号 | 功能 | 状态 | 说明 |
|---|---|---|---|
| F01 | 原生接入（唯一 loadSubtitle 入口） | ✅ 已实现 | 返回标准数组，validate 零 issues |
| F02 | 多源并行 | ✅ 已实现 | 4 源并行调度，单源 8 秒超时护栏 |
| F03 | 中文字幕优先 | ✅ 已实现 | 评分基础分由语言形态决定，中文轨恒居前（两用例实证） |
| F04 | IMDb/TMDB ID 匹配 | ✅ 已实现 | OS/SubDL 走 ID 直查；SubSource 走 IMDb；ASSRT 为关键词源（其 API 无 ID 搜索） |
| F05 | 季集识别 | ✅ 已实现 | 上下文直给＋标题/文件名 SxxExx、中文季集、NxM 解析（复用已验证实现） |
| F06 | 自动下载（函数内取链直出） | ✅ 已实现 | 逐条解析、失败跳过、最多 10 条 |
| F07 | SRT/ASS/VTT 兼容 | ✅ 已实现 | 返回源端可得格式；ASS 仅在源端直给时纳入（ASSRT detail 文件挑选） |
| F08a | 源端免包化 | ✅ 已实现 | SubDL unpack=1 拆包优先；OS 换链选格式；ASSRT 整包仅单文件且集号吻合时直出 |
| F08b | 后端解包托管 | ⏸ 不在本阶段 | 修订口径：本阶段不做后端 |
| F09 | 故障隔离 | ✅ 已实现 | 故障隔离用例实证（两源 401 不影响其余源） |
| F10 | Key 独立配置 | ✅ 已实现 | 每源独立参数；个人版构建注入、干净版全空 |
| F11 | 评分排序 | ✅ 已实现 | 0.3.0 逻辑＋热度加成＋听障罚分（净室实现） |
| F12 | 去重 | ✅ 已实现 | URL 去重＋标题/语言指纹去重 |
| F13 | 双语识别 | ✅ 已实现 | flags 双语识别，评分加权＋语言标注 |
| F14 | 发行版本匹配 | ✅ 已实现 | 载体类型（disc/web/tv）与平台标记（NF/AMZN/ATVP 等）一致性加减分，材料含上下文 link |
| F15 | 缓存 | ✅ 已实现 | Widget.storage 候选缓存＋源内池缓存，30 分钟 TTL |
| F16 | 独立启停 | ✅ 已实现 | 每源一个枚举开关参数 |
| F17 | 健康检查 | ⚠️ 部分 | 以诊断日志的 provider-ok/fail 事件＋汇总计数呈现；无独立的健康检查入口（字幕模块契约只有 loadSubtitle 一个入口，无法另设） |
| F18 | 诊断日志 | ✅ 已实现 | console 结构化日志，参数开关，故障用例实证 |
| F19 | 翻译 | ⏸ 后端扩展 | 修订口径：本阶段不做 |
| F20 | 时间轴校准 | ❌ 不可行 | 修订口径：不做（模块与后端均拿不到用户音轨，无从对齐） |
| F21 | Whisper | ⏸ 后端扩展 | 修订口径：本阶段不做（音轨来源为前置未决项） |
| F22 | 自动故障恢复 | ✅ 已实现（模块内口径） | 单源失败自动隔离、取链失败自动尝试下一候选、OS 换链格式回退；跨启动自愈不适用于无状态模块 |

## 未验证项（如实标注）

1. **实机播放未验**：未在 Rex App 内导入 1.0.0 并实际播放验证——按项目纪律，无真实客户端播放证据不标记实机验收通过。待导入个人版后以验收片目实测。
2. **harness live 模式不可用**：官方测试脚本的代理拒绝本机沙箱的 DNS 解析结果（198.18 假 IP 段），
   与 0.3.0 同一环境限制；联网真实性由真实响应夹具覆盖，模块代码本身的 HTTP 路径与 0.3.0 已验证实现一致。
3. **SubSource 全链路未实测**：Jimmy 尚无该源 Key，适配器按调研实查的接口形态实现，带 Key 的搜索/列表
   未端到端验证；且该源下载返回 ZIP/RAR 归档，Rex 端能否直接使用其下载链接未验证（归档解包属 F08b）。
   调研另记该源 2026-12 有「持 Key 搜索恒 0 结果」的未结 Issue，拿到 Key 后须先复核。
4. **OpenSubtitles 搜索端点的 301**：实查其搜索端点会 301 重定向到「查询参数字母序」的同路径地址
   （边缘层规范化）。模块沿用 0.3.0 的参数顺序构造 URL，依赖宿主 HTTP 层跟随重定向（与 0.3.0 相同）；
   夹具按最终 200 响应录制。此点只能在实机环境最终确认。
5. **直链可达性**：ASSRT/SubDL 直链由各源官方接口在真实响应中签发、模块解析无误；其在家庭网络
   （App 实际环境）下的可达性未验（同 0.3.0 的沙箱出口限制）。另注：SubDL 直链按其接口惯例在
   查询参数中自带 api_key（源端返回即如此），介意时可在 SubDL 后台重置 Key。

## 源选择备注

- Gestdown/Subvault 本阶段不接入：仅剧集（TVDB 键）、中文实测为空，不符合中文字幕优先目标（调研结论）。
- 有效源按实际可用性计：当前 3 个已验证源＋1 个待验源，不为凑数接入高风险源（修订口径）。
