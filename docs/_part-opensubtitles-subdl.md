# 字幕源摸底调研：OpenSubtitles 与 SubDL（只读调研）

> 调研日期：2026-12-15（Asia/Shanghai）。方法：官方文档/帮助中心/定价页抓取（browser.open）+ 本机 shell `curl` 可达性实测（经平台出口代理）。
> 全文区分两类证据：****＝官方（或注明出处的二手）页面文字；****＝本次 curl 实际返回。需要 API Key 才能验证的调用一律标注「未实测（需 Key）」，不编造结果。
> 注意：`www.opensubtitles.com` 与 `subdl.com` 对 shell curl 均返回 Cloudflare 403，但通过网页抓取通道可正常读取页面内容；403 是抓取通道被拦，不等于站点不可用。

---

## 一、OpenSubtitles（opensubtitles.com）

### 1. 官方 API 有无、文档地址

- 有官方 REST API，基址 `https://api.opensubtitles.com/api/v1`，取代旧 opensubtitles.org 的 XML-RPC API。依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api ；https://opensubtitles.tawk.help/article/about-the-api
- `GET https://api.opensubtitles.com/` 返回 HTTP 301，`Location` 指向官方 Stoplight 文档站 `https://opensubtitles.stoplight.io/docs/opensubtitles-api/`（curl 响应头实测）。
- API 文档托管在 Stoplight：`https://opensubtitles.stoplight.io/`（帮助中心 Getting Started 一文链接指向该站）。依据：https://opensubtitles.tawk.help/article/getting-started
- Stoplight 文档站为 JS 渲染，本次文本抓取只取到站点外壳、未取到各端点的参数表全文；端点级参数以下文官方博客教程与帮助中心为准，Stoplight 全文待后续用浏览器逐页核。
- API Key 在账号的 API Consumers 页创建：`https://www.opensubtitles.com/en/consumers`（官方博客与多个 SDK 均指向此页）。依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api
- 该 consumers 页本次抓取返回 403（Cloudflare 拦截抓取通道），未能亲验页面内容，URL 本身由官方博客链接确认。

### 2. 认证方式

- 双层认证：
- **Api-Key（应用级，必需）**：每个请求带请求头 `Api-Key: <key>`，标识调用应用；缺失返回 403 `You cannot consume this service`。
- **用户 JWT（可选，用于按用户额度下载）**：`POST /api/v1/login` 以账号 username/password 换取 token，后续请求带 `Authorization: Bearer <token>`；token 同时决定下载计入哪个账号的额度。
- 另强制要求 `User-Agent: <应用名> v<版本>`（如 `MySubtitleCLI v1.0`），缺失返回 403 `User agent required`；响应统一 JSON（`Accept: application/json`）。
依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api
- 无 OAuth。仅靠 Api-Key（不登录用户）即可搜索与下载（走匿名小额度）；登录用户后改走该账号额度。依据：同上官方博客 Step 2 / Step 7。
- 与文档一致：假 Api-Key 调搜索 → 403 `You cannot consume this service`；无 token 调 `GET /api/v1/infos/user` → 401 `No token in request`（详见第 7 节）。

### 3. 搜索接口形态

- 端点：`GET /api/v1/subtitles`，返回 JSON（`data[]`，含 `attributes` 与 `feature_details`）。依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api
- 已确认的搜索维度：
- `query`：片名/标题文本搜索；
- `imdb_id`：支持，规范形式为**纯数字、去 `tt` 前缀与前导零**（如 `133093`），否则 301 到规范 URL；
- `tmdb_id`：支持（二手开发者指南给出 `GET /api/v1/subtitles?tmdb_id=27205&languages=en` 示例；且实测搜索结果 `feature_details` 同时含 `imdb_id` 与 `tmdb_id` 字段）。依据：https://apidog.com/blog/opensubtitles-api/（二手）；实测响应见第 7 节；
- `moviehash`：**支持哈希搜索，为其特色能力**——文件大小 + 首 64KB + 尾 64KB 的 64 位求和指纹（16 位十六进制）；可与 `query` 同请求并用，哈希命中结果排前并带 `"moviehash_match": true`；
- `languages`：逗号分隔语言码（如 `en,fr`、`zh-cn`）；
- `season_number` / `episode_number`：支持季集过滤；
- 其他过滤：`hearing_impaired`、`foreign_parts_only`、`machine_translated` 等（官方博客「Where to go next」列明，完整参数表在 Stoplight，未逐项亲验）。
依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api ；https://opensubtitles.tawk.help/article/about-the-api（该文亦称可按 title、release name、IMDb ID、file hash 搜索）
- **规范化 URL 规则（接入必须处理）**：查询参数须按字母序排列、值小写、空格编码为 `+`、不带默认值参数；不合规 URL 返回 HTTP 301 跳转到规范 URL（API 在 CDN 后，靠规范 URL 共享缓存）。依据：同上官方博客 Step 4。
- 上述 301 行为已复现（见第 7 节）。

### 4. 下载接口形态

- **二次请求换链**：搜索结果每条字幕含 `files[].file_id`；下载须 `POST /api/v1/download`，请求体如 `{"file_id":..., "sub_format": "srt"}`，返回 JSON `{link, file_name, remaining}`，其中 `link` 为**临时下载链接**，再对该链接发普通 GET 取文件本体；`remaining` 为当日剩余下载数。依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api
- 可输出格式清单（免 Key 信息端点）：`GET /api/v1/infos/formats` → `{"output_formats":["srt","sub","mpl","webvtt","dfxp","txt"]}`，即下载可指定 srt / sub / mpl / webvtt / dfxp / txt；未见 ass 直出（接入 Rex 时 ass 需求需另行转换或换源）。
- 带真实 Key 的 `POST /download` 换链与链接有效期未实测。

### 5. 限额（免费/付费）

- **搜索不限量、下载限量**（帮助中心口径）。依据：https://opensubtitles.tawk.help/article/getting-started
- 下载额度（按身份/等级）：
- 匿名（仅应用 Api-Key、未登录用户）：**5 次 / 24 小时 / 每 IP**；
- 登录用户：按等级递增。两篇官方帮助文章口径有出入——Getting Started 称普通注册用户 **10 次/日**，About the API 称免费账号 **20 次/日**，接入时以账号页/`infos/user` 实时返回为准，不要写死；
- 贡献徽章等级：Bronze 50 / Silver 100 / Gold 200 / Platinum 300 次/日；
- VIP（付费订阅）：**1,000 次/日**，且有多格式下载、整季一键下载等权益；
- 另有面向专业/商用的 Pro / professional package（更高或不限量、无需用户登录凭据），价格未在已取到的官方页面公开，需联系官方。
依据：https://opensubtitles.tawk.help/article/getting-started ；https://opensubtitles.tawk.help/article/about-the-api ；https://opensubtitles.tawk.help/article/user-levels-basic-vip
- 请求速率：免费档 **5 请求/秒/每 IP**，Pro 档 50 请求/秒；响应头含 `x-ratelimit-limit-second`、`x-ratelimit-remaining-second`、`ratelimit-*`，超限返回 429 `API rate limit exceeded`。依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api
- 第三方应用文档亦记载「免费账号 20 次下载/日、搜索不需要账号、下载才需要」，与 About the API 口径一致。依据：https://www.galaco.me/docs/substantial/en/getting-subtitles/downloading/

### 6. 第三方接入条款口径

- 官方明确面向第三方应用提供 API（媒体播放器、流媒体平台等场景），并给出上架检查清单：每请求带 Api-Key/User-Agent/Accept、URL 规范化、跟随重定向、处理 429、尊重下载额度、**不得把开发者自己的账号凭据打包进应用，应让每个用户用自己的账号登录**。依据：https://blog.opensubtitles.com/opensubtitles/how-to-build-a-movie-subtitle-finder-cli-with-python-and-the-opensubtitles-api
- **商用口径矛盾，需注意**：帮助中心 Terms of Service 对网站文件写有「Commercial use prohibited」；但 About the API 又明确为商业应用提供 professional packages（不限量、无需登录凭据）。结论：个人/非商用接入路径清晰；**商用分发前必须走官方 professional package 或书面确认，不能默认免费档可商用**。依据：https://opensubtitles.tawk.help/article/terms-of-service ；https://opensubtitles.tawk.help/article/about-the-api ；另见法律信息页 https://opensubtitles.tawk.help/article/legal-information
- 署名要求：第三方应用 SubStantial 的文档称「OpenSubtitles asks apps that use it to say where subtitles come from」，其应用内展示 `Subtitles provided by OpenSubtitles.com` 并链接回官网。官方 Stoplight/帮助中心原文中的署名条款本次未取到全文，**署名要求按「很可能有、待官方原文复核」处理**，接入时建议默认加署名。依据：https://www.galaco.me/docs/substantial/en/getting-subtitles/downloading/

### 7. 当前可达性实测（2026-12-15，本机 curl）

| # | 请求 | 结果 |
|---|---|---|
| 1 | `GET https://api.opensubtitles.com/api/v1/infos/formats`（无 Key） | **200**，返回格式清单（见第 4 节） |
| 2 | `GET https://api.opensubtitles.com/api/v1/infos/languages`（无 Key） | **200**，返回完整语言码表 JSON |
| 3 | `GET https://api.opensubtitles.com/api/v1/infos/user`（无 token） | **401** `{"errors":["No token in request"]}` |
| 4 | `GET /api/v1/subtitles?query=inception&languages=en`（无 Key、参数非规范序） | **301**（跳转规范 URL，与文档记载一致） |
| 5 | `GET /api/v1/subtitles?languages=en&query=inception`（无 Key、规范序、`curl -L` 跟随跳转、带规范 User-Agent） | **200**，返回 58 条结果（`total_count:58, total_pages:2`），首条含 `feature_details{imdb_id:1375666, tmdb_id:27205, year:2010}`。注：此为实测现象，疑为 CDN 缓存路径下搜索可匿名返回；官方文档口径仍是搜索需 Api-Key，**不得据此推论可长期无 Key 依赖** |
| 6 | 同上但带假 `Api-Key: invalid_test_key_000` | **403** `{"message":"You cannot consume this service"}` |
| 7 | `POST /api/v1/download`（无 Key，`{"file_id":123}`） | **403** 同上文案 |
| 8 | `GET https://api.opensubtitles.com/` | **301** → Stoplight 文档站 |
| 9 | `GET https://opensubtitles.stoplight.io/` | **200**（curl）；文本抓取仅得 JS 外壳 |
| 10 | `GET https://www.opensubtitles.com` / `/en/consumers` | curl 与抓取通道均 **403**（Cloudflare 拦截本环境出口，非站点故障的证据） |

- 带真实 Key 的搜索/下载全流程：**未实测（需 Key）**。

---

## 二、SubDL（subdl.com）

### 1. 官方 API 有无、文档地址

- 有官方 API，官方文档页：**https://subdl.com/api-doc**（标题「Search and Download API」，本次已完整抓取全文）。核心搜索端点 `https://api.subdl.com/api/v1/subtitles`。依据：https://subdl.com/api-doc
- 同页还记载：账号状态端点 `GET /api/v1/me`、付费版自动补全/搜索端点 `/api/v1/auto`、`/api/v1/search`、付费翻译 API `/api/v1/pro/translate/...`（及 v2 `/api/v2/ai/translations`）。依据：https://subdl.com/api-doc
- 免费 API Key 在账号面板获取（api-doc 原文： "You can get a free API key from your SubDL account panel"）；第三方指南给出面板路径 `subdl.com/panel/api`。依据：https://subdl.com/api-doc ；https://fushi.moe/faq/subtitle-download.en

### 2. 认证方式

- **单一 API Key**，无 OAuth、无账号密码换 token 流程：
- 搜索/状态接口：Key 以查询参数传递 `?api_key=<key>`（必填）；
- 翻译等接口文档称 Key 亦可放在 `Authorization: Bearer` 或 `X-API-Key` 请求头；
- 付费用户下载文件时可用 `?api_key=` 参数或 `x-api-key` 头做鉴权下载（计账号额度）。
依据：https://subdl.com/api-doc
- 网站端搜索与下载字幕本身免费、无需账号；**账号仅在上传字幕、使用 API、订阅 Pro 时需要**。依据（官网字幕页 FAQ 原文）：https://subdl.com/subtitle/sd12721615/my-crazy-feminist-girlfriend/swedish
- 无 Key 与假 Key 调用均被拒（见第 7 节），与「api_key 必填」文档一致。

### 3. 搜索接口形态

- 端点：`GET https://api.subdl.com/api/v1/subtitles`；`api_key` 必填，且至少再带一个检索参数（`film_name`、`file_name`、`sd_id`、`imdb_id`、`tmdb_id` 五选一以上）。依据：https://subdl.com/api-doc
- 完整参数表（api-doc 原文）：
- `film_name` 片名文本；`file_name` **按文件名文本搜索**；`sd_id` SubDL 自有 ID；`imdb_id`（如 `tt1375666`，带 tt）；`tmdb_id`（数字）；
- `type`：`movie` / `tv`；`season_number`、`episode_number`：季集；`year`：年份；`languages`：逗号分隔大写语言码（如 `EN,FR`）；
- `subs_per_page`：默认 10、最大 30；`comment=1` 附作者评论；`releases=1` 附发布列表；`hi` 听障过滤；`full_season` 整季包过滤；`unpack=1` 展开季包内单集文件（含每文件的 `format`、`size`、`md5`、`url` 等）；`client` 标识接入方（枚举含 `bazarr`、`stremio`、`kodi`、`subdl_player`、`custom_integration`、`other`）；`prefer_followed=1` 按 Key 主人关注/屏蔽的上传者重排（文档明确提示：Key 服务多用户时不要开）。
依据：https://subdl.com/api-doc
- **无文件哈希搜索**：api-doc 参数表中没有 hash/moviehash 类参数，`file_name` 只是文件名文本匹配——与 OpenSubtitles 的 moviehash 精确指纹形成关键差异。依据：https://subdl.com/api-doc
- 响应 JSON：`{status, results[], subtitles[]}`；`results` 为匹配的影视条目（含 `imdb_id`、`tmdb_id`、`sd_id`、`year` 等），`subtitles` 为首个条目的字幕数组，含 `release_name`、`url`、`season`、`episode`、`fps`、`hi`、`full_season` 等及季包区间 `episode_from/episode_end`。错误响应 `{status:false, error:...}`。依据：https://subdl.com/api-doc
- 带真实 Key 的搜索响应未实测；上表字段均来自官方文档示例。

### 4. 下载接口形态

- **直链下载、无需二次换链**：把搜索响应里字幕的 `url`（如 `/subtitle/3197651-3213944.zip`）拼到下载域即得文件：`https://dl.subdl.com/subtitle/3197651-3213944.zip`。整包为 **zip**。依据：https://subdl.com/api-doc
- 季包拆单集：`unpack=1` 时每个包内文件有独立直链 `https://dl.subdl.com/subtitle/{n_id}/{file_n_id}`，可直接下单个原始字幕文件（示例 `format:"srt"`）。依据：https://subdl.com/api-doc
- 鉴权下载（可选）：付费用户给下载链接加 `?api_key=` 或 `x-api-key` 头后，下载计入账号级付费下载额度；不带鉴权则走匿名额度（300 次/日/每 IP，见第 5 节）。依据：https://subdl.com/api-doc
- `GET https://dl.subdl.com/subtitle/test.zip`（伪造文件名）→ **404**，证明下载域可达且按文件寻址（真实文件下载未实测，需先经有 Key 的搜索拿到真实 `url`）。

### 5. 限额（免费/付费）

- 官方 api-doc「Account Status」节原文口径：
- **免费 Key：2,000 请求/日**；
- **Pro：30,000 请求/日 + 2,000 次 Key 鉴权下载/日 + 最多 10 个受管 API Key**；
- 匿名下载：**300 次/日/每 IP**（不带 Key 鉴权时）；
- 付费专属的 auto/search 端点：最高 600 请求/分钟/每 Key；
- 限流为**账号级**（account-wide），各 Key 分别计数、可在面板查看；`GET /api/v1/me` 可查账号、套餐、每 Key 用量与账号级请求/下载额度。
依据：https://subdl.com/api-doc
- 官方定价页 https://subdl.com/pro （2026-12-15 抓取，页面当时带 New Year Sale 年付折扣，以下为标价）：
- **Plus $3/月**：60 次 AI 翻译/月、网站端免广告不限量下载；**不提升 API 限额**（仍为免费档 2,000 请求/日）；
- **Pro $5/月（或 $48/年）**：120 次 AI 翻译/月、**30,000 API 请求/日 + 2,000 API 下载/日**、多 Key 管理、search/autocomplete/最佳发布匹配 API；
- **Max $10/月**：300 次 AI 翻译/月、**60,000 请求/日 + 5,000 下载/日**、10 个受管 Key；
- **Ultra $100/月（页内促销 $90，或 $900/年）**：面向应用开发者/企业，**1,000,000 请求/日（每 Key 最高 20 请求/秒）+ 40,000 下载/日**、600 次 AI 翻译/月、10 个 Key；下载额度账号级合并计算、每日 00:00 UTC 重置。
依据：https://subdl.com/pro
- 第三方应用文档对免费档的记载（2,000 搜索/日、300 下载/日/每 IP）与官方 api-doc 一致，可互证。依据：https://www.galaco.me/docs/substantial/en/getting-subtitles/downloading/

### 6. 第三方接入条款口径

- **官方明确为第三方接入而设计**：api-doc 的 `client` 参数直接枚举 `bazarr`、`stremio`、`kodi`、`custom_integration` 等接入方；定价页称 Pro 面向「custom plugins, bots, and apps」，Ultra 明确定位「for application developers and startups / so your app, bot fleet, or service…」；官网列有官方 Stremio 插件、Bazarr provider、VLC 扩展等集成。结论：第三方播放器/插件接入是其官方支持场景，Rex 这类聚合模块在形态上落在 `custom_integration` 口径内。依据：https://subdl.com/api-doc ；https://subdl.com/pro
- 已取到的官方 api-doc 与 pro 页中**未见署名（attribution）要求**，亦未见禁止商用的表述（Ultra 档本身就是卖给应用开发者的）。依据：https://subdl.com/api-doc ；https://subdl.com/pro
- SubDL 官网 ToS 原文页本次未直接取到；二手转述称其条款要点为：服务仅提供字幕的搜索/上传/编辑/翻译/下载，不提供影视文件、种子或流媒体链接，字幕文件本身可能受版权保护、合法使用责任在用户。**正式接入前须复核官网 ToS 原文**，本条不作为定论。依据（二手）：https://www.itechguides.com/subdl-which-command-line-subtitle-downloader-should-you-use/ ；https://subdl.com/api-doc（该文对官方 API 文档的转述与本文亲抓结果一致）

### 7. 当前可达性实测（2026-12-15，本机 curl）

| # | 请求 | 结果 |
|---|---|---|
| 1 | `GET https://api.subdl.com/api/v1/subtitles?api_key=test`（假 Key） | **403**，JSON `{"status":false,"statusCode":403,"error":"not_authorized","message":"Not Authorized"}` |
| 2 | 同端点带成形参数 `api_key=invalid_test_key_000&film_name=Inception&type=movie`，连测 3 次 | 均为 **403** 同上 JSON，耗时约 0.9–1.4 秒，稳定复现 |
| 3 | 同端点**不带** `api_key` | **403** 同上 JSON（证明 Key 为硬性必填，与文档一致） |
| 4 | `GET https://dl.subdl.com/subtitle/test.zip` | **404**（下载域可达） |
| 5 | `GET https://subdl.com`（curl 直连） | **403**（Cloudflare 拦截本环境出口）；同一站点页面经网页抓取通道可正常读取（api-doc、pro、字幕页均已取到全文） |
| 6 | 备注 | 本次有一批较早的 SubDL curl 尝试返回 HTTP 000（超时无响应），随后重试即稳定返回 403；判断为当时出口代理瞬时不稳，不作为站点不可达证据 |

- 带真实 Key 的搜索/下载全流程：**未实测（需 Key）**。

---

## 三、接入评估要点（基于以上事实，供 Rex 聚合字幕模块决策）

1. **匹配能力互补**：OpenSubtitles 独有 `moviehash` 文件指纹精确匹配；SubDL 无哈希，但有 `file_name` 文本 + 丰富的发布/帧率/季包元数据与 `unpack` 拆包能力。
2. **下载链路**：OpenSubtitles 需 `POST /download` 二次换临时链且可指定输出格式（srt/webvtt 等，无 ass）；SubDL 为 zip 直链（季包可拆单文件直链），接入更简单，但拿到的是打包文件、需本地解压。
3. **额度模型不同**：OpenSubtitles 卡点在「下载次数」（免费账号 10–20 次/日口径不一、VIP 1,000/日），搜索免费；SubDL 卡点在「请求数」（免费 Key 2,000/日）+ 匿名下载 300/日/IP，Pro 后额度宽松（30,000 请求 + 2,000 下载/日，$5/月）。
4. **Key 归属**：两家都要求接入方使用（或让用户提供）自己的 Key；OpenSubtitles 官方明文禁止把开发者账号凭据打包分发，应做「用户自填 Key/账号」设计；SubDL 免费 Key 申请门槛低（注册即得），且支持多 Key 管理与 `client=custom_integration` 标识。
5. **合规待办**：OpenSubtitles 商用需 professional package/书面确认且很可能有署名要求（待官方原文复核）；SubDL 的 ToS 原文待复核。两项均建议在正式发布前完成。
