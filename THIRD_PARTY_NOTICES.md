# Third-Party Notices（草稿，随 1.0.0 交付整理）

本项目为 Rex 字幕模块 Subtitle Ultimate。以下第三方项目的成果以「借鉴架构/思路」或
「接口形态参考」方式被使用；本仓库代码为独立实现，未直接打包任何第三方代码文件。

## 架构借鉴（MIT，可复用，本项目仅借鉴形态）

- **SubSense**（https://github.com/h9wrd/SubSense ，MIT License）
  借鉴其 BaseProvider / ProviderManager 适配器框架形态：本项目的 `src/providers/base.js`
  以普通对象适配器 + 注册表调度实现同样的分层（search/resolve 两段式、引擎不依赖具体源）。
  若未来直接引入其代码，须在此保留其版权与许可声明全文。

- **tokimo**（tokimo-lab/tokimo-package-subtitle-aggregator，MIT License）
  其 `src/providers/` 单文件适配器作为源接口细节（端点、参数、分页）的参考蓝本，
  本项目适配器以 JavaScript 独立重写，未复制 Rust 代码。

- **baranwang/rex-widget-libs**（MIT License）
  Rex 侧开发工具链参考（类型定义、脚手架、加密构建插件）；1.0.0 未直接使用其代码，
  后续若引入构建插件须在此补记版本与许可文本。

## 思路借鉴（GPL-3.0 / 无许可证 —— 净室实现，未复制代码）

- **Bazarr**（GPL-3.0）、**SubHunter**（GPL-3.0）
  仅借鉴评分/匹配的「维度划分」思路（语言、发行版本、季集、听障、热度等维度存在性），
  本项目的全部权重常量与实现均为自拟与独立编写，未复制其代码、常量表与文案。

- **Subtitles-Addon**、**ForwardWidgets**（无许可证文件）
  仅作生态调研对象，代码完全未复用。

## 接口与数据来源（各源服务条款适用）

- OpenSubtitles（api.opensubtitles.com）：官方 REST API，Api-Key 认证；下载受其账号配额约束。
- ASSRT 射手网（api.assrt.net）：官方 API，Token 认证；其条款要求署名——字幕服务由 assrt.net 提供。
- SubDL（api.subdl.com）：官方 API，api_key 认证。
- SubSource（api.subsource.net）：官方 API v1，X-API-Key 认证。

各源返回的字幕内容版权归原字幕作者/权利方所有，本模块仅做搜索与链接聚合，不分发字幕文件。
