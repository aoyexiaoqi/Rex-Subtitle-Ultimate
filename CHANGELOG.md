# Changelog

## 1.0.0 — 2026-12-15

- 首个正式版本。模块 id `rex.subtitle.ultimate`，唯一字幕入口 `loadSubtitle`。
- 字幕源：ASSRT、OpenSubtitles、SubDL（复用 0.3.0 已验证接口实现）、SubSource（新增，未实测）。
- 架构：源码模块化（providers 适配器 / core 调度与故障隔离 / matching 评分去重 / cache / utils），
  构建脚本拼接为单文件成品；适配器形态借鉴 SubSense（MIT）。
- 功能：多源并行 + 单源 8 秒超时 + 故障隔离；中文字幕优先评分（双语/ASS/特效加权、
  发行版本与平台匹配、热度加成、听障与机翻降权）；TMDB/IMDb ID 匹配；季集识别；
  函数内取链直出（失败跳过尝试下一个候选，最多 10 条）；内容去重（URL + 标题/语言指纹）；
  Widget.storage 候选缓存（30 分钟）；每源独立 Key 与启停；诊断日志开关。
- F08a 源端免包化：SubDL unpack=1 拆包直链优先、OpenSubtitles 换链按格式选 srt/vtt（失败回退）。
- 按偏差分析修订口径：SubHD 移除；有效源按实际可用性计；F19/F20/F21 不在本版本范围内。
