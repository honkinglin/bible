<div align="center">

# 圣经微光 · Bible Insights

**免费的中英双语读经网站，附逐章解经。**

[在线访问](https://bible-ten-omega.vercel.app) · [反馈问题](https://github.com/honkinglin/bible/issues/new) · [参与贡献](CONTRIBUTING.md)

[English](README.md) · 简体中文

[![CI](https://github.com/honkinglin/bible/actions/workflows/ci.yml/badge.svg)](https://github.com/honkinglin/bible/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Notes: CC BY-SA 4.0](https://img.shields.io/badge/notes-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-CONTENT.md)

![马太福音 5 章，右侧为解经面板](docs/images/screenshot.png)

</div>

## 这是什么？

很多人想读圣经，却常被陌生的历史、习俗和难懂的经文卡住。圣经微光把中英文经文并排放在一起，并为每一章配上通俗的解经：一分钟导读、读者常问的问题、重点经文、字词注释和生活应用。

经文一字不改地采用已出版的可靠译本。解经由 AI 按照[明确的写作原则](docs/commentary-guidelines.md)辅助撰写，发布前自动检查经文引用是否正确，任何人都可以指出问题、帮助修正。

## 功能

- **中英对照的全本圣经**：中文有和合本、当代译本，英文为 Berean Standard Bible；可选双语、纯中文或纯英文。
- **首页**：接着上次读、查看今天的读经计划；第一次来有推荐的起点；每天一节「今日经文」，66 卷书按类别排列。
- **书签**：给任何一节经文加书签，在「我的书签」里按添加时间或圣经顺序查看；只保存在你的设备上，不需要账号。
- **读经计划**：一年读完圣经、新约 90 天、四福音 30 天、诗篇与箴言 60 天；读完一章标记已读，漏了几天也能接着读。
- **全站搜索**：人名、地名、词语或整句经文，中英文都可以，经文和解经一起搜；按 `/` 或 `⌘K` 打开。
- **逐章解经**：导读、读者问答、核心亮点、字词注释、生活启发；点击节号直接跳到经文。
- **舒适的阅读体验**：羊皮纸、白天、夜间三种主题，四档字号，中英文界面；手机上解经以底部弹层显示。
- **经文分享图**：选几节经文、一种样式和尺寸，生成带出处和二维码的图片，适合发微信、朋友圈；长按二维码就能回到这段经文。
- **离线阅读**：可以像 App 一样添加到手机桌面；读过的章节自动保存，也可以一键下载全本（约 5 MB），没网也能读。
- **每章每节都有链接**（`/john/3`、`/john/3/16`），方便收藏和分享；自动记住上次读到的位置。
- **快速、易被搜索**：纯静态网站，每一章都预渲染成 HTML，搜索引擎和分享卡片都能读到。
- **内置反馈**：每段解经旁都有「有问题？」，点开即是预填好内容的 GitHub Issue。

## 快速开始

需要 Node.js 24 或更新版本。

```bash
git clone https://github.com/honkinglin/bible.git
cd bible
npm ci
npm run dev        # http://localhost:5173
```

```bash
npm run build      # 检查译本授权和解经、构建、预渲染 → dist/
npm run preview    # 在本地预览生产版本
```

## 文档

| 文档 | 内容 |
| --- | --- |
| [撰写解经](docs/commentary.md) | 用 GitHub Copilot、任意网页 AI 或 Claude API 生成解经；修改已有章节；校验 |
| [解经编写原则](docs/commentary-guidelines.md) | 所有解经遵守的写作规范（也是给 AI 的指令） |
| [圣经译本](docs/translations.md) | 使用了哪些译本、各自的授权，以及经文数据如何生成 |
| [部署与 SEO](docs/deployment.md) | Vercel / Cloudflare Pages、构建检查、预渲染、sitemap、分享卡片 |
| [项目结构](docs/architecture.md) | 目录结构、数据格式、路由和脚本 |

> 除「解经编写原则」外，详细文档为英文。

## 参与贡献

欢迎指出解经里的错误、错别字，或改进代码。最快的方式是点网站上任意解经旁的 **有问题？**。更多方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 授权

- **代码**：[MIT](LICENSE)
- **解经**（`public/data/commentaries/`）与网站文字：[CC BY-SA 4.0](LICENSE-CONTENT.md)
- **经文**：各译本保留各自的授权。和合本、BSB 为公有领域；圣经当代译本开放资源 © Biblica, Inc.，CC BY-SA 4.0。详见[圣经译本](docs/translations.md)。
