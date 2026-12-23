# 字幕源摸底调研（分片）：SubSource / A4kSubtitles / Podnapisi + Gestdown(Subvault) / YIFY Subtitles / SubtitleCat

- 调研日期口径：2026-12-15（实测均在 2026-12-15 当日完成，VM 出口为平台机房代理，部分站点对机房 IP 有 Cloudflare 挑战/空回复，文中已逐项标注「文档记载」与「实测结果」的区别）。
- 方法：官方文档/GitHub 源码查证（browser.search / browser.open）+ `curl` 可达性与无 Key 端点实测。
- 选源说明（替换）：任务指定的 3 个候补源中，Gestdown、YIFY Subtitles 经实测仍有效，保留；**Anime Tosho 已失效，替换为 SubtitleCat**，理由见文末附录 A（其 JSON feed/API 域名 `feed.animetosho.org` 已无服务、官方已宣布永久关停并停止新种子入库，作为字幕源不可接入）。

---

## 1. SubSource（subsource.net）

1. **官方 API**：有，官方 REST API。Base 为 `https://api.subsource.net/api/v1/`（Bazarr 官方 provider 源码 `_server_url()` 实证）。站点页脚含 API documentation 入口、注册后在 Dashboard 的「API & Plans」页签管理 Key 与套餐（Pro 套餐限额更高）。依据：https://raw.githubusercontent.com/morpheus65535/bazarr/master/custom_libs/subliminal_patch/providers/subsource.py ；https://www.itechguides.com/15-best-sites-to-download-subtitles-for-movies-and-tv/
- API 变更史（任务要求核实）：确有变更。旧版为无 Key/令牌式下载（如第三方实现里的 `https://api.subsource.net/v1/subtitle/download/{token}` 两步换令牌形态，见 https://deepwiki.com/luminazz/teki/5.1-subtitle-provider-implementations ）；现行版（a4kSubtitles 更新日志 v3.21.3 明记「SubSource: Fix and update API (now requires API key)」）已改为强制 API Key。依据：https://raw.githubusercontent.com/newt-sc/a4kSubtitles/master/packages/addons.xml
2. **认证方式**：API Key。请求头 `X-API-Key: <key>`，或查询参数 `api_key=`（实测 401 响应原文同时给出这两种方式，见第 7 项）；Key 须先注册免费账号后在 Dashboard 创建。Bazarr provider 源码以 `X-API-Key` 头发送。依据：同上 Bazarr subsource.py（`__init__` 中 `'X-API-Key': api_key`）。
3. **搜索接口形态**：
- 标题解析：`GET /api/v1/movies/search?searchType=imdb&imdb=<ttID>[&season=N]`，无 IMDb 时回退 `searchType=text&q=<title lowercase>[&season=N]`（Bazarr 源码 `search_titles()` 实证；支持 IMDb ID，未见 TMDB ID 参数）。
- 字幕列表：`GET /api/v1/subtitles?language=<逗号分隔的语言名>&limit=100&page=N&movieId=<id>[&seasonNumber=S&episodeNumber=E]`，单页上限 100、分页拉取（同源码 `query()` 实证）。电影与剧集均支持。
- 语言/中文：语言参数为 API 的语言名字符串（经 `subsource` converter 转换，含地区变体，a4k 更新日志多次修「foreign language / regional variants」处理）。内容侧定位：Subscene 关停（2024-05）后承接其部分存档，强项被多方记为阿拉伯语、印尼语、波斯语等（依据：https://renameflow.com/en/guides/download-subtitles ；https://www.documentarytube.com/blog/subscene-has-shut-down-what-happened-what-survived-and-the-best-alternatives/ ）。**未查到专门的中文字幕覆盖数据/榜单**，中文覆盖只能表述为「多语言之一、无据称强」，接入前需按片目抽测。
4. **下载接口形态**：二次请求直取归档：`GET /api/v1/subtitles/{subtitle_id}/download`（带同一 API Key），返回 **ZIP 或 RAR 归档**，内含字幕文件（多为.srt），客户端需解包并按集号挑文件（Bazarr 源码 `download_subtitle()`/`_open_archive()` 实证，明确注释「SubSource serves some subtitles as RAR archives」）。旧第三方实现另有 download_token 换链形态，属旧 API，不作现行口径。
5. **限额**：官方免费档 **60 次/分钟、1,800 次/小时、7,200 次/天**（多源一致：subflux provider 文档 https://pkg.go.dev/github.com/cplieger/subflux@v0.5.61/internal/provider/subsource ；Bazarr Issue #3792 中用户实测 dashboard 计数 https://github.com/morpheus65535/bazarr/issues/3792 ；SubStantial 文档「free SubSource key has 7,200 requests a day」https://www.galaco.me/docs/substantial/en/getting-subtitles/downloading/ ）。响应带 `X-RateLimit-*` 头，Bazarr 按其 Reset 头做全局节流。Pro/定制套餐限额更高（站点 API & Plans 页，具体数值未查到公开页）。
6. **第三方接入条款**：官方提供 API + Key + 付费套餐，即以「持 Key 接入」为预期路径；**未查到明确条款**禁止或额外限制第三方播放器接入（站点有 Terms/Privacy/DMCA 页脚链接，未逐条读到 API 专用条款原文）。
7. **可达性实测（2026-12-15）**：
- `GET https://api.subsource.net/api/v1/search`（无 Key）→ **401**，响应体原文：`{"error":"API key required","message":"Please provide an API key in the X-API-Key header or api_key query parameter"}` —— 证明 API 域名存活、现行路径为 `/api/v1/`、认证方式如上。**未实测（需 Key）**：带 Key 的搜索/下载全流程本次无 Key，未实测。
- `https://subsource.net` 与 `https://api.subsource.net/`（根路径）经 VM 机房出口 curl → **403（Cloudflare challenge，`Cf-Mitigated: challenge`）**；属出口 IP 被挑战，不等于站点宕机（第三方状态站亦记 403/Cloudflare，https://websitedown.info/is-subsource.net-down ）。
- 已知风险（文档记载）：2026-12-06 有 Bazarr 用户报告持有效 Key、dashboard 正常计数但搜索恒返回 0 结果（Issue #3792，未结），接入时需自备端到端验收片目。依据：https://github.com/morpheus65535/bazarr/issues/3792

## 2. A4kSubtitles（A4k）

> 先纠分发形态（任务要求核实）：**A4kSubtitles 不是字幕网站、也不是 Stremio 插件**；它是一个 **Kodi 多源字幕插件**（GitHub 组织 a4k-openproject，仓库自述「Multi-source subtitles addon for KODI」），为 Seren 等 Kodi 插件优化。任务背景中「Stremio 插件生态」的说法不准确——Stremio 侧并无此插件；其生态位是 Kodi repository 分发。

1. **官方 API**：无独立 HTTP API、无托管服务域名。它对外提供的是**进程内 Python API** `A4kSubtitlesApi`（含 `search()` 与 v3.26 起的 `quick_search()`），供其他 Kodi 插件在同一进程内调用（仓库 `a4kSubtitles/api.py` 实证）。插件本体分发：GitHub 仓库 https://github.com/a4k-openproject/a4kSubtitles （现行维护线另见 fork https://github.com/newt-sc/a4kSubtitles ，addons.xml 已到 v3.26.1），安装源为 Kodi repository zip：`https://a4k-openproject.github.io/a4kSubtitles/packages/`（仓库 README Installation 节）。依据：https://github.com/a4k-openproject/a4kSubtitles
2. **认证方式**：插件本身无账号/Key；凭据取决于其内部各源的设置（如 OpenSubtitles 需用户名/密码、SubSource 需 API Key、其 AI 翻译功能需 OpenAI/NexosAI Key——见 v3.21.1 更新日志）。依据：https://raw.githubusercontent.com/newt-sc/a4kSubtitles/master/packages/addons.xml
3. **搜索接口形态**：无网络端点；调用形态为 Kodi 播放上下文（标题、年份、季/集、IMDb 编号、文件名/文件 hash 与大小）→ 插件并行查询其内置源并聚合排序。其内置源以仓库 `a4kSubtitles/services/` 目录为准，共 6 个：`addic7ed.py`、`bsplayer.py`、`opensubtitles.py`（另有 `opensubtitles_quick.py`)、`podnadpisi.py`、`subdl.py`、`subsource.py`（实查 GitHub contents API，2026-12-15）。README 的 Providers Status 徽章亦只列 Addic7ed/BSPlayer/OpenSubtitles/Podnadpisi.NET（SubDL、SubSource 为后加）。语言：跟随 Kodi 首选语言设置、支持多语言并行与「其他语言保留少量结果」（v3.24.3）；更新日志有「Fix missing flag for Brazilian Portuguese and Chinese results」条目，说明结果集可含中文条目（来自其上游源），但**它本身不是字幕数据源、中文覆盖取决于所启用的上游**。
4. **下载接口形态**：无下载端点；插件在 Kodi 内把选中字幕下载、解包（归档内多集时按集挑选，见 v3.18.3 更新日志）、转码至 UTF-8 后交给 Kodi 挂载。对 Rex 的含义：只能借鉴其聚合/排序逻辑或移植其 provider 代码，不能作为远程字幕源接入。
5. **限额**：插件本身未公布限额；实际限额等于各上游源各自限额（如 SubSource 60/min 等）。
6. **第三方接入条款**：仓库为 **MIT License**（README/LICENSE 实证），代码可复用/移植；其调用的上游源条款各自独立，插件 README 未给出额外限制。
7. **可达性实测（2026-12-15）**：`https://github.com/a4k-openproject/a4kSubtitles` 与 `https://github.com/newt-sc/a4kSubtitles` curl 均 **200**（后者重定向/同名仓库可达）；仓库未归档、Releases 93 个。无服务端 API 可测，**API 全流程未实测（无 HTTP API、需在 Kodi 环境内运行）**。

## 3. Podnapisi（Podnapisi.NET，podnapisi.net）

1. **官方 API**：无公开的开发者 API 文档站。现行可用的是站点自身的 **JSON 搜索接口**（供其网页/合作播放器使用，社区维护的 Subliminal provider 以此为准，provider 注释指向其官方论坛帖说明参数：`https://www.podnapisi.net/forum/viewtopic.php?f=62&t=26164`）。历史另有更早的 XML 接口 ` /ppodnapisi/search?tbsl=1&sK=..&sJ=..&sY=..&sXML=1` 与下载 `/ppodnapisi/download/i/{id}`（2009–2011 年代 Kodi/Plex 插件日志实证，依据：https://forum.kodi.tv/printthread.php?tid=56083&page=44 ），**该 XML 形态应视为遗留、勿按它接入**；Arclight 的 Bazarr 行为规格甚至注记某上游快照中「Podnapisi provider 已被删除、不存在」，与 Subliminal 主线仍保留 provider 并存，说明其接口稳定性口碑不一。依据：https://arclight.moviemethat.com/docs/spec/subtitle-providers/
2. **认证方式**：无（搜索/下载均不需要账号或 Key；Subliminal、Sublarr 等均记「none」）。依据：https://sublarr.de/docs/user-guide/settings/providers/
3. **搜索接口形态**（现行，Subliminal 主线源码实证）：`GET https://www.podnapisi.net/subtitles/search/advanced`，参数 `keywords=<标题关键词>&language=<IETF 语言代码>`，剧集加 `seasons=S&episodes=E&movie_type[]=tv-series/mini-series`，电影 `movie_type=movie`，可选 `year=`，分页参数 `page=`；返回 JSON（含 `data[]`、`page`、`all_pages`，条目含语言、flags（含 hearing_impaired）、releases、movie.title/year/episode_info）。**不支持 IMDb/TMDB ID 搜索**，只有关键词+年份+季集。源码：https://raw.githubusercontent.com/Diaoul/subliminal/main/src/subliminal/providers/podnapisi.py
- 语言/中文：站点自称 100+ 语言、200 万+字幕（多家指南转述其首页口径，如 https://www.winxdvd.com/streaming-video/free-subtitles-download-sites.htm 记 101 语言）；公认强项是**欧洲语言尤其斯拉夫语系**（斯洛文尼亚语源站）与 FPS/听障字幕筛选，中文仅属长尾覆盖、无强覆盖证据。依据：https://renameflow.com/en/guides/download-subtitles （记「Podnapisi: European languages, especially Slavic」）。
4. **下载接口形态**：`GET https://www.podnapisi.net/subtitles/{subtitle_id}/download?container=zip` → **ZIP 归档**（内含单个.srt），客户端解包（Subliminal 源码 `download_subtitle()` 实证， namelist 多于 1 个文件即报错）。
5. **限额**：未公布。
6. **第三方接入条款**：未查到明确条款（无 API 条款页；长期被 Kodi/Subliminal/Bazarr 等第三方作为 provider 使用属既成事实，但不构成官方授权文本）。
7. **可达性实测（2026-12-15）**：**本次未能成功直连**——VM 出口 curl 访问 `https://www.podnapisi.net/`、`/subtitles/search/advanced?...`、旧 XML 接口均返回 **HTTP 000（curl 52 空回复/超时）**，与首轮根域名偶发 200/301 的结果不一致；独立指南在 2026-11-22 的检查中亦记其「not reachable」、另有检查记 **502 Bad Gateway**（依据：https://renameflow.com/en/guides/download-subtitles ；https://www.itechguides.com/15-best-sites-to-download-subtitles-for-movies-and-tv/ ）。结论口径：**站点未证实宕机，但可达性显著不稳定**，接入须做重试/熔断并把它排在备用顺位；其 JSON 接口本次因连不上**未完成实测**（参数形态来自维护中的 provider 源码，属文档记载）。

## 4. Gestdown（已更名 Subvault，gestdown.info → subvault.tv）

1. **官方 API**：有，公开 REST API，文档站 https://gestdown.readme.io/reference （含 OpenAPI Spec；subflux provider 文档亦指向此地址：https://pkg.go.dev/github.com/cplieger/subflux@v0.5.61/internal/provider/gestdown ）。**更名事实**：Bazarr v1.6.3-beta.35（2026-11-18）起 provider 由 Gestdown 更名为 Subvault 以匹配上游新名，API 基址现为 `https://api.subvault.tv`（Bazarr 源码 `_BASE_URL = "https://api.subvault.tv"`）；旧基址 `api.gestdown.info` 本次实测仍可用（见第 7 项）。依据：https://whatsnew.fyi/product/bazarr/releases/v1.6.3-beta.35 ；https://raw.githubusercontent.com/morpheus65535/bazarr/master/custom_libs/subliminal_patch/providers/subvault.py
- 内容来源：Addic7ed 的社区代理/镜像（「community-run mirror of Addic7ed content」）。依据：https://arclight.moviemethat.com/docs/spec/subtitle-providers/
2. **认证方式**：无（无账号、无 Key；Bazarr/subflux 均记「No account / No configuration required」）。
3. **搜索接口形态**（文档+实测一致）：
- 解析剧集：`GET /shows/external/tvdb/{tvdb_id}`（也可用剧名解析，见文档站 Getting Started）；404 = 未找到。
- 取字幕：`GET /subtitles/get/{show_id}/{season}/{episode}/{language_name}`，语言为英文语言名（如 `English`）；另可按季整季取（文档站 Subtitles 节）。
- **仅剧集、无电影**；**不支持 IMDb/TMDB 搜索参数**（以 TVDB 为键；但响应里带 tmdbId 字段，见实测响应）。不支持标题直搜取字幕（须先解析 show id）、不支持 hash。
- 语言/中文：语言集承袭 Addic7ed（以欧美语言为主）。**实测中文为空**：对 Game of Thrones S01E01 请求 `.../Chinese` 返回 `{"matchingSubtitles":[]}`（HTTP 200、非报错），同集 English 返回多条——即该源**基本无中文字幕**，只能作英文/欧洲语言源。
4. **下载接口形态**：直链下载：搜索响应每条含 `downloadUri`（如 `/subtitles/download/{subtitleId}`），`GET {base}{downloadUri}` 直接返回字幕本体（实测 Content-Type `text/srt`、带 filename 的.srt，见第 7 项），无需换链、无归档。
5. **限额**：官方未公布数值限额。已知行为限额：上游未抓到该集时返回 **HTTP 423**，客户端惯例重试 3 次、间隔 30 秒（Bazarr 行为规格与源码 `_retry_on_423` 实证）。
6. **第三方接入条款**：公开 API 文档站即面向第三方开发者；**未查到明确条款**设限（无 ToS 中禁止接入的文本证据）。
7. **可达性实测（2026-12-15，全部无 Key 实测通过）**：
- `GET https://api.gestdown.info/shows/external/tvdb/121361` → **200 JSON**：`{"shows":[{"id":"5cDtLwfXnmbMzYaTtbIRtj","name":"Game of Thrones",...,"tvDbId":121361,"tmdbId":1399}]}`；`https://api.subvault.tv/shows/external/tvdb/121361` 同样 200 同内容。
- `GET https://api.gestdown.info/subtitles/get/{show_id}/1/1/English` → **200**，返回多条 `matchingSubtitles`（含 version、hearingImpaired、downloadUri、downloadCount、source=Addic7ed）。
- `GET https://api.gestdown.info/subtitles/download/4iojyRdrzNiBFdwsoemdjh` → **200 `text/srt`**，41,318 字节，内容为正常 SRT 时间轴——搜索→下载全链路实测闭环。
- 注：`https://gestdown.info/` 根域名首轮 curl 曾超时（000），但其 API 子域名稳定 200；接入应直连 `api.subvault.tv`（现行名）并以 `api.gestdown.info` 作回退。

## 5. YIFY Subtitles（yifysubtitles.ch）

1. **官方 API**：**无 API**（subflux 明确把 YIFY 列为「have no API」的例外源之一，只能抓取网页）。依据：https://github.com/cplieger/subflux 。坊间名为「yifysubtitles」的 npm 包等均为第三方抓取库，非官方 API。
2. **认证方式**：无（无账号、无 Key；Bazarr 目录记「No login or API key」）。依据：https://github.com/LavX/bazarr-provider-catalog
3. **搜索接口形态**（抓取形态，Bazarr provider 源码实证）：`GET https://yifysubtitles.ch/movie-imdb/{imdb_id}` 返回该片字幕列表 HTML 页（404 = 该 IMDb 无收录），解析表格行得语言/版本/评分/上传者；站点网页另有标题搜索 `GET /search?q=<title>`。**仅电影、无剧集**（无季集参数）；支持 IMDb ID 直达，不支持 TMDB ID。源码：https://raw.githubusercontent.com/morpheus65535/bazarr/master/custom_libs/subliminal_patch/providers/yifysubtitles.py
- 语言/中文：自称 50+ 语言、面向 YIFY/YTS 发行版本对轴。**实测含中文**：Inception（tt1375666）列表页中出现 `chinese` 语言条目（语言清单含 arabic、chinese、english 等 40+ 项，2026-12-15 实测抓取）。中文条目数量与质量随片目波动，无官方统计。
4. **下载接口形态**：两步抓取：列表页 → 字幕详情页 `/subtitles/{slug}` → 页内 `a.download-subtitle` 链接 → 下载 **ZIP 归档**（内含.srt），客户端解包（Bazarr 源码 `download_subtitle()` 实证，校验 `is_zipfile`）。注意有指南警告该站部分下载按钮可能跳转第三方页，接入时须校验响应 Content-Type/文件头。依据：https://www.itechguides.com/15-best-sites-to-download-subtitles-for-movies-and-tv/
5. **限额**：未公布。第三方客户端的自律惯例可参考 subflux：尊重 robots.txt、单次搜索/下载 ≤4 请求、自动请求间隔 ≥10 秒、遇 403/429/503 全站暂停 ≥1 小时（同上 subflux 仓库说明）。
6. **第三方接入条款**：未查到明确条款（无 API 条款；存在抓取生态与 robots.txt，条款口径只能记「未查到明确条款、按抓取源对待」）。
7. **可达性实测（2026-12-15）**：`GET https://yifysubtitles.ch/search?q=Inception` → **200**（标题「Search results for 'Inception'」）；`GET https://yifysubtitles.ch/movie-imdb/tt1375666` → **200**，页内含大量 `/subtitles/inception-2010-{language}-yify-{id}` 详情链接——IMDb 直达列表实测可用。首轮根域名 curl 曾有一次超时（000），重试即 200，属偶发抖动。

## 6. SubtitleCat（subtitlecat.com）

1. **官方 API**：**无 API**（无开发者文档；所有第三方接入均为网页抓取，Bazarr+ 目录将其归类为 scraper provider，Emby 插件 ThunderCat 亦为抓取实现）。依据：https://github.com/LavX/bazarr-provider-catalog ；https://github.com/drunkleee/Emby.Subtitle.ThunderCat
2. **认证方式**：无（搜索/下载不需要登录或 Key）。
3. **搜索接口形态**（抓取形态，多实现一致）：`GET https://www.subtitlecat.com/index.php?search=<关键词>` 返回结果表 HTML，行内详情页形如 `/subs/{cat_id}/{ReleaseName}.html`。**仅关键词搜索**，不支持 IMDb/TMDB ID、季集结构化参数（剧集靠关键词+文件名里的 SxxExx 匹配，Emby 插件即如此做）。依据：https://deepwiki.com/cbingb666/115master/5.2-file-list-enhancements （`index.php?search={keyword}` 实现剖析）；https://pypi.org/project/subcli/0.1.1/
- 语言/中文：站点卖点是「下载或翻译成 100+ 语言」——详情页按语言给出下载位，并提供机器翻译兜底（搜索页 meta 原文：「download them, or translate them into any of 100+ languages for free」，2026-12-15 实测抓取）。原生字幕以英文等为主；**中文主要依赖其翻译功能而非原生中文库**，未查到原生中文字幕库规模的证据，接入定位应为「英文源+机翻兜底」。
4. **下载接口形态**：详情页内每种语言一个直链元素 `#download_{lang}`，href 形如 `/subs/{id}/{Release}-{lang}.srt`，**直接返回.srt 文件**（实测从 Inception 详情页提取到 ar/bg/da/en/fr/my/es 等多条.srt 直链）；个别第三方工具记有下载为.zip 的情形，接入时按响应头判断。依据：2026-12-15 实测抓取 https://www.subtitlecat.com/subs/1604/Inception.2010.html 的链接集合。
5. **限额**：未公布。
6. **第三方接入条款**：未查到明确条款（第三方抓取工具 subcli 仅提醒「Use it responsibly and respect subtitle licensing」，非站点条款）。
7. **可达性实测（2026-12-15）**：`https://www.subtitlecat.com/` 与裸域均 **200**；`GET /index.php?search=Inception` → **200** 且返回真实结果行（多条 `/subs/{id}/Inception...html`）；详情页 → **200**（约 180 KB）且含可直达的.srt 链接——搜索→详情→直链三段实测闭环。

---

## 附录 A：Anime Tosho 为何被替换（失效判定）

- 官方关停进程（文档记载）：Anime Tosho 于 2026-02-05 宣布永久关停、2026-05-09 停止新种子入库，站点转为存档；其 feed/API 域名 `feed.animetosho.org` 已于约 2026-10-26 从 DNS 移除（NXDOMAIN），`animetosho.net/.xyz` 等所谓迁移域名与真站无关。依据：https://laev.hexdocs.pm/Laev.Sources.html ；Bazarr+ 目录亦标注其为「Archive-only provider…New torrent ingestion stopped on May 9, 2026」https://github.com/LavX/bazarr-provider-catalog
- 原接入形态（存档价值）：曾以 JSON feed 按 AniDB episode id 查内嵌字幕附件（.ass/.srt 及字体附件，xz 打包），无 Key。依据：https://pkg.go.dev/github.com/cplieger/subflux@v0.5.61/internal/provider/animetosho
- 实测（2026-12-15）：`https://animetosho.org/` 与其搜索页 **200**（存档站本体还在），但 `https://feed.animetosho.org/json` curl **HTTP 000、无响应**——字幕 feed/API 通道已死，无法作为 Rex 的在线字幕源接入。故以同为「无 Key、可立即抓取接入」的 SubtitleCat 替换其生态位；若 Rex 后续需要动漫.ass 字幕，Anime Tosho 仅可作离线存档挖掘对象，不作在线源。

## 附录 B：接入优先级速览（基于本次实测）

| 源 | 类型 | 认证 | ID 支持 | 中文 | 本次实测 |
|---|---|---|---|---|---|
| Gestdown/Subvault | 官方 API（仅剧集） | 无 | TVDB | 基本无（实测空） | 搜索+下载全链路 200 ✅ |
| SubSource | 官方 API（电影+剧集） | API Key | IMDb/文本 | 无强覆盖证据 | 无 Key 端点 401 ✅；带 Key 未实测（需 Key） |
| YIFY Subtitles | 抓取（仅电影） | 无 | IMDb | 有（实测含 chinese 条目） | 列表页 200 ✅ |
| SubtitleCat | 抓取 | 无 | 仅关键词 | 靠机翻兜底 | 搜索+直链.srt ✅ |
| Podnapisi | 站点 JSON 接口 | 无 | 仅关键词+季集 | 长尾、欧语强 | 本次 000 未连通 ⚠️ |
| A4kSubtitles | Kodi 插件（非源） | — | — | 取决于上游 | 仓库 200；无 HTTP API 可接 |
