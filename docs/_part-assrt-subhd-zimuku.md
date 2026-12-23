# 字幕源摸底调研：ASSRT / SubHD / Zimuku（字幕库）

- 调研日期口径：2026-12-15（Asia/Shanghai）。所有「实测」均指当天从本机（VM，经平台出口代理）以 curl（UA 伪装 Chrome 120）或公开网页抓取实际发出的请求；所有「文档/页面记载」均指当天打开的页面原文。
- 严格区分：`` = 官方文档/站点页面/第三方资料写明；`` = 本次真实请求结果；`` = 需要 Token/登录/浏览器会话才能验证、本次未做的部分。
- 注意同名干扰：`assrt.ai` 是另一个同名 AI 测试工具，与字幕站 assrt.net 无关，本报告已排除（依据：https://www.assrt.ai/t/assrt-token 页面自述与 assrt.net 的区别）。

---

## 一、ASSRT 射手网（伪）— assrt.net

### 1. 官方 API 有无 / 文档地址

- 有官方 API，且有官方文档页：`https://assrt.net/api/doc`（该链接由 assrt.net 首页 HTML 中的「API」入口 `href="/api/doc"` 实查得到，当天打开成功；文档页标题「API文档 - 射手网(伪)」，页末标注「最后修改：2020/04/27」）。依据：https://assrt.net/api/doc
- API 服务器域名为 `api.assrt.net`，另有替代域名 `api.makedie.me`；终结点形如 `/v1/foo/bar?{args}`，GET/POST 均可，回复 JSON。依据：https://assrt.net/api/doc
- 文档列出的全部终结点只有四个：`sub/search`、`sub/detail`、`sub/similar`、`user/quota`。依据：https://assrt.net/api/doc
- 站点规模（首页自报）：438,848 个字幕、2,243,796 个文件、121,465 个用户。依据：https://assrt.net/

### 2. 认证方式

- Token 认证。Token 为 32 位随机数字+大小写字母；注册后在「用户面板」查看/重置自己的 API Token。所有 API 请求如无特别说明均需带 Token，两种带法：①查询参数 `?token=TOKEN`；②请求头 `Authorization: Bearer <redacted> Token 本身没有「申请审批」环节，注册账号即可得。依据：https://assrt.net/api/doc
- 无 Token 调 `GET https://api.assrt.net/v1/sub/search?q=Dune` → HTTP 400，JSON `{"status":20001,"errmsg":"invalid token"}`；调 `sub/detail?id=1` 同样 400/20001。与文档错误表（20001 = invalid token）一致。带真实 Token 的调用。
- 网页端搜索不需要登录（见第 3 条实测）。

### 3. 搜索接口形态

- API 搜索：`GET/POST https://api.assrt.net/v1/sub/search`，参数：
- `q`（必填，搜索字符串，文档正文称至少长度 3、错误表称关键词长度必须大于 3，两处口径略有出入）；
- `pos`（可选，分页起始位置）、`cnt`（可选，返回数量，一次最多 15，默认 15）；
- `is_file=1`（可选，把 q 当作不含扩展名的视频文件名，忽略压制组/视频参数以外的噪声）、`no_muxer=1`（可选，忽略压制组信息，默认同时启用 is_file）；
- `filelist=1`（可选，同时返回压缩包内文件列表，但不返回文件下载链接）。
依据：https://assrt.net/api/doc
- **不支持 IMDb/TMDB ID 参数**：文档参数表里没有 imdb/tmdb 字段；季集匹配靠把 `SxxExx`/文件名写进 q（官方示例 q 即为完整文件名 `Gone.with.the.Wind.1939.1080p.BluRay.x264-WiKi`，返回结果含 `videoname`、native_name 中的「第17季第26集」等文本）。语言也不是搜索入参，而是出参：结果 `lang.langlist`（如 langdou/langkor 布尔）+ `lang.desc`（如「韩 双语」），需客户端自行过滤。依据：https://assrt.net/api/doc
- 网页搜索：首页表单 `GET /sub/?searchword=<关键词>`，可加 `&sort=` / `sort=rank` / `sort=relevance`；`searchword=Dune` 实测 HTTP 200（31,176 B），结果条目链接形如 `/xml/sub/645/645224.xml`（字幕 ID 为整数，如 645224）。依据：https://assrt.net/sub/?searchword=Dune （当天实测 URL）
- 另有 `sub/similar?id=<6位整数ID>` 返回与某字幕相似的 5 个字幕，响应格式同 search。依据：https://assrt.net/api/doc

### 4. 下载接口形态

- 没有独立「下载终结点」：先调 `sub/detail?id=<ID>`，响应中 `url` 字段即下载地址，形如 `http://file0.assrt.net/download/<id>/<文件名>.rar?_=1450914208&-=f281c84e...&api=1`（带时间戳与哈希的一次性签名直链）；压缩包内单文件另有 `filelist[].url`，形如 `http://file0.assrt.net/onthefly/<id>/-/1/<文件名>.srt?...&api=1`，可单独下包内单个字幕。依据：https://assrt.net/api/doc
- 官方明示：**不要保存下载地址**——「每次生成的下载地址都是唯一的而且具有一定的有效时间」，必须每次经 detail 现取。依据：https://assrt.net/api/doc
- 返回格式以压缩包为主：detail 示例的 filename 是 `.rar` 整包，包内才是 `.srt` 等单文件；`subtype` 字段标注格式（如 `Subrip(srt)`、`VobSub`）。社区 Kodi 插件记载其直出格式含.srt/.smi/.ssa/.ass/.sup、压缩包.zip/.rar。依据：https://assrt.net/api/doc ；https://deepwiki.com/taxigps/xbmc-addons-chinese/3.2-subtitle-services
- 带 Token 的 detail→下载全链路。

### 5. 限额

- 官方配额明确公布：**初始配额 20 次/分钟，且每个 Token 与每个 IP 共享同一配额**——不同 Token 同 IP 合计 20 次/分钟，同一 Token 不同 IP 也合计 20 次/分钟。超限错误码 30900「you are exceeding request limits」。需要更高配额可邮件申请、审核后开通（非商业、高质量字幕发布者优先）。当前配额可经用户面板或 `GET /v1/user/quota` 查询（响应示例 `quota: 20`）。依据：https://assrt.net/api/doc
- 无 Token 调 `/v1/user/info`（非文档终结点）→ HTTP 404 `{"status":20400,"errmsg":"API endpoint not found"}`，与文档错误表 20400 一致；`user/quota` 本身带 Token 才可用。

### 6. 第三方接入条款

- 官方口径是**欢迎个人免费接入、但有署名义务**：文档首页称「我们承诺为个人用户提供免费的API服务，商业合作请洽（站方邮箱）」「使用ASSRT API完全免费，但请在合适的位置添加来源说明及本站链接，例如：字幕服务由提供」。商业使用需另行洽谈。依据：https://assrt.net/api/doc
- `robots.txt`：`GET https://assrt.net/robots.txt` → HTTP 200（1,248 B），内容只有 Cloudflare 的 content-signal 说明模板（解释 search/ai-input/ai-train 信号含义），**没有任何 User-agent/Disallow 行，也没有给出任何 content-signal 的 yes/no 取值**——即 robots 层面未对爬取作具体禁止或许可。依据：https://assrt.net/robots.txt
- 结论：第三方接入的正式通道就是官方 API（Token+署名+20 次/分钟）；绕过 API 的网页爬取未查到明确条款，按「未查到明确条款」处理。

### 7. 当前可达性实测（2026-12-15）

- `https://assrt.net/` → HTTP 200，`Server: cloudflare`，有 CF-RAY，但**无挑战拦截**，普通 curl 直接拿到首页 HTML（13,632 B）。
- `https://api.assrt.net/`（根路径）→ 302 跳 `http://assrt.net/` → 301 → 200 首页（API 根路径本身无内容，属正常）。
- API 搜索/详情无 Token 均即时返回 JSON 错误（见第 2 条），证明 API 服务在线且鉴权生效。
- 网页搜索 `/sub/?searchword=Dune` → 200 并返回真实结果列表。
- 本机出口代理偶发 `Proxy CONNECT aborted due to timeout`（同日多次重试后均成功），属本机出口抖动，不计为站点故障。

**接入评估一句话**：三源中唯一有官方 API、官方配额与官方署名条款的源，接入路径最干净；代价是必须由用户自备 Token、20 次/分钟（Token+IP 双维共享）需做节流与缓存、无 ID 匹配只能关键词+文件名匹配。

---

## 二、SubHD — subhd.tv

### 1. 官方 API 有无 / 文档地址

- **没有对外官方 API，也未查到官方 API 文档**。社区项目一律以「抓取（Scrapes）」方式接入：Bazarr+ 社区 Provider 目录对 subhd 的描述是「Scrapes SubHD.tv … No login or API key」，版本 0.1.9。依据：https://github.com/LavX/bazarr-provider-catalog
- 站点页面内部确实存在 `/api/` 开头的站内接口（如下载预备、评分，见第 3/4 条），但那是网页自身调用的内部接口、非对外开放 API，且 robots 明确禁止爬虫访问（见第 6 条）——不得当作官方 API 引用。
- 历史上该站字幕也常被其它聚合工具以抓取方式接入（如 ChineseSubFinder 的 subhd Supplier，其方法注释即「DownFile 下载字幕 过防水墙」）。依据：https://pkg.go.dev/github.com/allanpk716/ChineseSubFinder@v0.45.1/pkg/logic/sub_supplier/subhd

### 2. 认证方式

- 搜索与字幕详情页**无需登录**：匿名 curl 即可打开首页、搜索页、`/a/<sid>` 字幕页，匿名 POST 下载预备接口亦成功（见第 4 条）。站点同时提供「登录/注册」（`/set/login`、`/set/reg`），但本次匿名链路未被要求登录。
- 社区记载相互矛盾需注意：有第三方文章称 SubHD「不同来源对其是否需要注册/关注公众号的描述不完全一致，以实际打开时的页面要求为准」。依据：https://www.xripr.com/guzhang/217.html 。本次（2026-12-15）实测口径：搜索+prepare-download 匿名可用；最终 `/down/` 直取被 Cloudflare 挑战拦下（见第 7 条），与登录无关、是浏览器会话问题。
- 无 Token/Key 体系。

### 3. 搜索接口形态

- 网页搜索路径：`GET https://subhd.tv/search/<URL编码关键词>`——该形态由站点自己的前端 JS（`/public/js/subhd.js`，当天自 subhd.tv 拉取实查）证实：搜索按钮执行 `window.location.href = "/search/" + text`，历史/全部结果链接均为 `/search/<encodeURIComponent(query)>`；站内导航亦有现成例 `/search/2160`。依据：https://subhd.tv/ （首页及其引用的 https://subhd.tv/public/js/subhd.js?v=20260714-1 ）
- 联想接口：`GET https://subhd.tv/searchD/<关键词>` 返回 JSON `{success, con, text, items[]}`，items 含 `id/title/title2/year/type(Movie|TVSeries)/rating/poster`。以 `Dune` 实测返回 8 条，含「沙丘 Dune (2021)」「沙丘2 Dune: Part Two (2024)」「沙丘：预言 第一季 (2024)」。依据：https://subhd.tv/searchD/Dune （当天实测 URL）
- 搜索结果页：`GET /search/Dune` → HTTP 200（106,183 B HTML），结果先落到作品页 `/d/<数字ID>`（如 `/d/3001114`），作品页再列该作品的全部字幕条目；字幕条目页为 `/a/<短码sid>`（如 `/a/aSyIHt`）。`/d/` 的数字 ID 与豆瓣 ID 同形（联想结果海报 URL 为 `img.subhd.me/poster/douban/<id>_600.webp`），但站点未声明该 ID 的来源，本报告只记「同形」不下断言。依据：https://subhd.tv/d/36996291 ；https://subhd.tv/a/aSyIHt
- 参数面：只有关键词一个入参——**没有季集、语言、年份等结构化筛选参数，也不支持 IMDb/TMDB ID 搜索**；季集与语言靠结果文本匹配：作品页字幕列表直接标注如「S02.KR.E01-08」「简体/繁体/韩语」「SRT/ASS」等（当天打开的作品页实见）。依据：https://subhd.tv/d/36996291
- 作品页同时展示豆瓣/IMDb 评分区块（当天实见两项均为 0），说明站内作品与外部评分有关联展示，但不提供按外部 ID 的检索入口。依据：https://subhd.tv/d/36996291

### 4. 下载接口形态

- 两段式网页中转，非直链：
1. 字幕页 `/a/<sid>` 上下载按钮带 `data-sid="<sid>"`（实查 `/a/aSyIHt` HTML 中为 `subtitle-prepare-download` + `data-sid="aSyIHt"`）；
2. 前端 JS 以 `POST https://subhd.tv/api/sub/prepare-download`、JSON 体 `{"sid":"<sid>"}` 请求，成功响应 `{"success":true,"url":"/down/<sid>"}` 后再跳转该 url。JS 源码当天实查自 https://subhd.tv/public/js/subhd.js?v=20260714-1 。
3. 匿名 POST prepare-download（sid=aSyIHt）→ HTTP 200 `{"success":true,"url":"/down/aSyIHt"}`，未要求登录/验证码。
4. 但对 `/down/aSyIHt` 直接 curl HEAD → **HTTP 403，`Cf-Mitigated: challenge`**（Cloudflare 挑战页）——裸 HTTP 客户端拿不到文件，需要能通过 CF 挑战的真实浏览器会话；这与社区实现「下载需过防水墙、要用浏览器（rod）」的记载一致。依据：https://pkg.go.dev/github.com/allanpk716/ChineseSubFinder@v0.45.1/pkg/logic/sub_supplier/subhd
- 返回内容形态：字幕页自列其包含的多个单文件（如某条目含 `.en.srt` 29k、`.zh-en.ass` 59k、`.zh-en.srt` 42k、`.zh.srt` 29k 共 4 个文件），格式以 SRT/ASS 单文件为主、一条字幕可含多语言多格式文件；`/down/` 实际下发是整包还是单文件因 CF 挑战未取到。第三方指南称该站「不少字幕以 ZIP、RAR 或 7z 压缩包提供」。依据：https://subhd.tv/a/aSyIHt ；https://renameflow.com/zh-cn/guides/download-subtitles

### 5. 限额

- 官方调用限额：**未公布**（无 API，自然无 API 配额说明；站内亦未查到下载次数上限的官方公示）。
- ChineseSubFinder 的 subhd Supplier 存在 `OverDailyDownloadLimit()` 方法，说明社区接入时观察到/预设了「每日下载上限」一类限制，但具体数值未在可查文档中给出，不得当作官方限额引用。依据：https://pkg.go.dev/github.com/allanpk716/ChineseSubFinder@v0.45.1/pkg/logic/sub_supplier/subhd

### 6. 第三方接入条款

- `robots.txt` 全文仅四行：`User-agent: *` / `Disallow: /api/` / `Disallow: /down/` / `Allow: /`。即站点以 robots 明确**不许爬虫访问其内部 API 路径与下载路径**——恰好覆盖 prepare-download 与 /down/ 两段下载链路。依据：https://subhd.tv/robots.txt
- 除 robots 外，未查到站点有允许第三方接入/爬取的说明或公告。结论：第三方接入无官方授权口径，且 robots 对核心下载路径明示 Disallow，合规风险在三源中最高。
- 字幕页页脚有版权声明：「字幕仅作语言学习之用，版权归片方所有」。依据：https://subhd.tv/a/aSyIHt

### 7. 当前可达性实测（2026-12-15）与现行域名

- `https://subhd.tv/` → HTTP 200（`Server: cloudflare`，无挑战），首页 HTML 94,240 B；搜索页、联想 JSON、字幕页、prepare-download 均匿名实测可用（见上）。
- 现行域名以站点自报为准：首页横幅明示「网站可能被墙，请记住以下域名：subhd.me subhd.one」；字幕页页脚另列出同站域名链接：subhd.tv、subhd.me、subhd.one、subhd.cc、subhd.com、subhd.top、subhdtw.com。依据：https://subhd.tv/ ；https://subhd.tv/a/aSyIHt
- `https://subhd.me/` 经网页抓取当天打开成功且内容为最新首页（与.tv 同站）；但本机 curl 对 subhd.me / subhd.one / subhd.tv/robots.txt 曾遇 `Proxy CONNECT aborted due to timeout`（本机出口代理抖动，随后其它路径均成功），不据此判镜像死亡。
- 唯一实测到的硬拦截在下载段：`/down/<sid>` 裸 curl → 403 Cloudflare challenge（见第 4 条）。

**接入评估一句话**：资源最新最活、搜索链路（/search/ + /searchD JSON）匿名可用且结构友好，但无官方 API、下载段有 CF 挑战需浏览器会话、且 robots 明示 Disallow /api/ 与 /down/——技术上可抓、条款上最不干净，接入前需先做合规裁决。

---

## 三、Zimuku（字幕库）— zimuku.org 等多域名

### 1. 官方 API 有无 / 文档地址

- **没有官方 API、没有官方 API 文档**。所有已知接入均为非官方网页抓取：开源工具 subfinder 的 Zimuku 实现类名为 `HTMLSubSearcher`，DeepWiki 对其定性为「requires parsing HTML responses（需要解析 HTML）」，与射手（原 shooter.cn）的哈希 API 明确对比。依据：https://deepwiki.com/ausaki/subfinder/4.2-zimuku-(zimuku.cn)
- Kodi 社区字幕插件对 Zimuku 的定性同为「Web scraping」，且其抓取目标域名写的是镜像 `zmk.pw` 而非 zimuku.org。依据：https://deepwiki.com/taxigps/xbmc-addons-chinese/3.2-subtitle-services
- 本报告涉及的 Zimuku 接口形态全部标注为**非官方（社区抓取实现）**。

### 2. 认证方式

- 社区抓取实现不需要账号/Token，靠的是站点下发的反爬校验参数维持会话：Kodi 插件记载其搜索需带 `vertoken`（从首页解析的 CSRF 式令牌），请求另附 `security_verify_data` 安全参数，并维护 HTTP 会话重试。依据：https://deepwiki.com/taxigps/xbmc-addons-chinese/3.2-subtitle-services
- 即：无正式认证体系，但有面向机器人的 vertoken/安全参数门槛，属「网页会话+反爬令牌」模式。

### 3. 搜索接口形态（非官方）

- 两套社区实现给出的搜索路径不一致，反映站点/镜像差异，接入时须以目标域名实测为准：
- subfinder 默认：`http://zimuku.org/search/`（关键词拼在其后），且明确说「网站域名可能随时间变化，可用 --api_urls 自定义」。依据：https://deepwiki.com/ausaki/subfinder/4.2-zimuku-(zimuku.cn)
- Kodi 插件：`http://zmk.pw/search?q={query}&vertoken={token}`。依据：https://deepwiki.com/taxigps/xbmc-addons-chinese/3.2-subtitle-services
- 搜索流程多级：搜索结果页（`div.item.prel` 条目）→ 字幕组/合集页（sublist 表格，含格式、作者、语言、评分、下载量）→ 详情页。季集靠解析字幕名中的季号做过滤（电视剧按 season 匹配子组、电影取第一组），**没有结构化的季集/语言查询参数，不支持 IMDb/TMDB ID 匹配**。依据：https://deepwiki.com/ausaki/subfinder/4.2-zimuku-(zimuku.cn)
- 语言与格式（subfinder 口径）：语言 `zh_chs`（简体）/`zh_cht`（繁体）/`en`（英文）/`zh_en`（双语）；格式 `ass`、`srt`——均为结果侧属性、客户端过滤，非搜索入参。依据：https://pypi.org/project/subfinder/1.0.2/
- 反抓措施：站点有时不直接返回结果、而是返回一段 JS 跳转页，社区实现需用正则还原跳转 URL 并最多重试 5 次。依据：https://deepwiki.com/ausaki/subfinder/4.2-zimuku-(zimuku.cn)
- 本次对 Zimuku 搜索页的实时打开：当天从本机出口与网页抓取通道访问其各域名均失败（见第 7 条），未能亲自复核现行搜索页结构。

### 4. 下载接口形态（非官方）

- 网页中转、至少两跳：详情页（形如 `https://zimuku.org/detail/<数字ID>.html`，例 /detail/113846.html）取元素 `#down1` 的 href 得到下载页 → 下载页取 class 为 `btn btn-sm` 的**第二个**链接（第一个被社区实现标注为假/备用按钮）才是最终下载链接；全程需带 Referer 逐跳传递。依据：https://deepwiki.com/ausaki/subfinder/4.2-zimuku-(zimuku.cn) ；详情页样本：https://zimuku.org/detail/113846.html
- 返回格式：详情页样本显示条目标题直接带 `.zip` 后缀、格式标注 SRT 与 ASS/SSA；社区实现称「Zimuku 字幕通常是 ZIP 或 RAR 压缩包」，RAR 需 unrar 工具解包。依据：https://zimuku.org/detail/113846.html ；https://deepwiki.com/ausaki/subfinder/4.2-zimuku-(zimuku.cn)
- ChineseSubFinder 的 zimuku Supplier 同样是三级页面结构（其实测结构含 DetailUrl → SubDownloadPageUrl → DownloadUrl 三字段与 Season/Episode 客户端解析），与 subfinder 的两跳记载互证「详情→下载页→文件」的形态。依据：https://pkg.go.dev/github.com/allanpk716/ChineseSubFinder@v0.33.12/internal/logic/sub_supplier/zimuku （注：该 pkg.go.dev 页面为较旧版本 v0.33.12 的存档文档）

### 5. 限额

- 官方限额：**未公布**（无 API、无公开配额说明）。
- 第三方排查文称 zimuku.net 近期曾返回 HTTP 429 限流、且「能打开首页但搜索或下载报错/429」被归因为触发防火墙或请求频率限制——说明站点侧存在未公开阈值的频率限制，数值未知。依据：https://www.xripr.com/guzhang/217.html

### 6. 第三方接入条款

- **未查到明确条款**：本次未查到 Zimuku 站点关于爬取/第三方接入的说明、公告或开发者条款。
- 其 robots.txt 本次：`https://zimuku.org/robots.txt` 经网页抓取通道失败（网络错误、无 HTTP 状态），本机 curl 对 zimuku 各域名的请求亦全部代理超时（见第 7 条），未能取到 robots 正文，不对 robots 内容下任何结论。
- 侧面信号（非条款）：站点部署了 vertoken、安全参数、JS 跳转等反自动化措施（见第 2/3 条），且 Netcraft 站点报告曾把 zimuku.org 首页标题记录为「网站防火墙」。依据：https://sitereport.netcraft.com/?url=https%3A%2F%2Fzimuku.org

### 7. 当前可达性实测（2026-12-15）与现行域名

- **本次从本机通道未能打开 Zimuku 任何域名**，逐项记录如下（均为 2026-12-15 当天）：
- curl（经本机平台出口代理）：`zimuku.org`、`zimuku.la`、`zimuku.net`、`zmk.pw` 及 `zimuku.org/robots.txt`、`zimuku.la/robots.txt` 全部 `Proxy CONNECT aborted due to timeout`（代理 CONNECT 超时、无 HTTP 状态码）；
- 网页抓取通道：`https://zimuku.org/` 与 `https://zimuku.la/` 均为网络错误（DNS/超时/连接拒绝类、无 HTTP 状态）；`https://zmk.pw/` 返回 HTTP 404（根路径 404，不排除其子路径仍在）；`https://zimuku.org/robots.txt` 同为网络错误。
- 对照：同一时段、同一出口下 assrt.net 与 subhd.tv 均可正常访问，故该失败至少包含 Zimuku 侧因素（域名/防火墙/网络路径），但本机代理本身当天亦有偶发超时，**不能据此断言站点已关停**。
- 域名历史与现状（第三方排查文，2026-11-27 发布）：字幕库历史使用过 zimuku.cn、zimuku.net、zimuku.la、zimuku.org，备用域名 zmk.pw，「官网本身是不固定的」；zimuku.cn 有跳转 zimuku.la 的记载（第三方站点档案）。搜索索引中 zimuku.org 的详情页最近一条可见抓取为 2026-05-30（/detail/113846.html），证明.org 至少在 2026 年中仍是内容域名。依据：https://www.xripr.com/guzhang/217.html ；https://zimuku.org/detail/113846.html
- 结论：Zimuku 的「现行可用域名」本次**未能实测确认**，接入前必须先解决其可达性（换出口/浏览器通道复测），否则无法进入实现阶段。

**接入评估一句话**：无官方 API、只能多级 HTML 抓取且带 vertoken/JS 跳转反爬，域名长期漂移；本次实测各域名从本机通道全部不可达——三源中接入成本与不确定性最高，建议排在最后并先做可达性专项复测。

---

## 四、三源横向小结（2026-12-15 口径）

| 维度 | ASSRT | SubHD | Zimuku |
|---|---|---|---|
| 官方 API | 有，文档 https://assrt.net/api/doc | 无（仅站内内部接口） | 无 |
| 认证 | 注册得 Token（query 或 Bearer） | 匿名可用（搜索/下载预备） | 无账号，vertoken 反爬令牌 |
| 搜索形态 | API `q/pos/cnt/is_file/no_muxer`，JSON | 网页 `/search/<词>` + `/searchD/<词>` JSON 联想 | 网页 `/search/` 多级 HTML（非官方记载） |
| ID 匹配 | 不支持 IMDb/TMDB 参数 | 不支持（作品页 ID 与豆瓣同形，未声明） | 不支持 |
| 下载形态 | detail 现取签名直链（file0.assrt.net），整包+包内单文件 | prepare-download → `/down/<sid>`，后段有 CF 挑战 | 详情页→下载页→最终链接，ZIP/RAR 为主 |
| 官方限额 | 20 次/分钟（Token 与 IP 共享） | 未公布 | 未公布（第三方称见过 429） |
| 接入条款 | 官方欢迎个人接入、须署名、商用洽谈 | robots 明示 Disallow `/api/`、`/down/` | 未查到明确条款；robots 未取到 |
| 2026-12-15 实测 | 全链路在线（带 Token 段未实测） | 搜索链路在线；/down/ 裸请求被 CF 挑战 | 各域名本机通道不可达，未能确认 |
