# 圣经微光·沉浸解经 (Bible Insights)

一个专为让普通读者与初学者轻松、有趣理解圣经而设计的双语圣经解读站点。

## 🌟 核心特色

1. **公有领域双语译本**
   - **中文**：**新标点和合本 (CUV)**，来自 [eBible.org](https://ebible.org/find/details.php?id=cmn-cu89s)，标注为 Public Domain；以及现代译本 **圣经当代译本开放资源**（Biblica Open Contemporary Bible），[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 授权，可在设置里切换。
   - **英文**：**BSB (Berean Standard Bible)**，2023 年起进入公有领域。
   - **视图自由**：支持**中英双语对照**、**纯中文**、**纯英文**三种视图。
   - 有版权的译本（圣经新译本 CNVS、NIV）只能本地自用，详见下文「译本与版权」。

2. **趣味解经与自问自答 (Q&A)**
   - **一分钟趣读**：告别枯燥教条，用现代通俗生动的语言讲清本章故事与背景。
   - **🤔 读者快问快答**：精选普通人读经时心中的尖锐疑惑（如“为什么先有光后造太阳？”、“蛇真的会说话吗？”），通俗幽默作答。
   - **✨ 核心看点高亮**：经文联动标记，点击解经中的经文节号直接高亮正文；正文重点一目了然。
   - **🌱 现代生活共鸣**：结合日常职场、人际、情绪与心灵，让圣经话语产生真实的温度。

3. **极致阅读体验**
   - 护眼羊皮纸 (Parchment)、柔和白天 (Light)、沉浸深色 (Dark) 三种主题。
   - 多档字体大小快速调节。
   - 全书 66 卷书分类导航（旧约律法书、历史书、智慧书、先知书；新约福音书、书信等），支持极速搜索与章节网格跳转。
   - 界面全语言支持中英文切换。
   - 每章都有独立链接（如 `/john/3`、`/john/3/16`），可以分享、收藏，浏览器前进/后退正常。
   - 自动记住上次读到的位置和所有阅读偏好。
   - 手机端：设置面板集中管理译本/视图/字号/主题，解经以底部弹层展示。

4. **关于本站（`/about`）**
   - 说明网站的初衷、AI 如何参与、审核流程（附实时解经进度）、信仰立场（使徒信经/尼西亚信经核心要点）、对争议问题的态度、译本授权和反馈渠道。
   - 入口：设置菜单底部、每章经文页脚、解经面板底部的说明。
   - **文字都在 `src/content/about.ts`**，改措辞只需改这一个文件；反馈地址 `FEEDBACK_URL` 目前指向 GitHub Issues。

---

## 🚀 启动与预览

```bash
# 启动本地开发服务器
npm run dev

# 构建生产版本
npm run build
npm run preview
```

启动后在浏览器打开 `http://localhost:5173` 即可浏览（端口被占用时会自动顺延，以终端输出为准）。

---

## 📜 译本与版权

经文数据由 `scripts/process_bible.py` 从 `raw_data/` 生成到 `public/data/`：

```bash
npm run data                                         # 只生成公有领域译本（和合本 + BSB），可公开部署
python3 scripts/process_bible.py --include-licensed  # 额外加入新译本 / NIV，仅限本地自用
```

- 译本登记在脚本里的 `TRANSLATIONS` 表中，`licensed: true` 表示有版权。
- `npm run build` 之前会自动运行 `scripts/check_licenses.mjs`：如果 `public/data` 里有版权译本，构建会被拦下，防止误部署。
- `raw_data/zh_cnvs.json`、`raw_data/en_niv.json` 已加入 `.gitignore`，不会被提交。

| 译本 | 授权 | 要求 |
| --- | --- | --- |
| 新标点和合本 `zh_cuv` | Public Domain | 无 |
| 圣经当代译本开放资源 `zh_ccb` | CC BY-SA 4.0 © Biblica, Inc. | 原样显示版权声明（已在每章底部显示，文字在 `process_bible.py` 的 `notice` 字段）；含当代译本经文的数据文件 `public/data/bible/*.json` 也按 CC BY-SA 4.0 共享。不要修改经文文字，也不要去掉 Biblica® 商标 |
| BSB `en_bsb` | Public Domain | 无 |

> 当代译本是意译本，常把相邻几节合成一段翻译（共 143 处），页面会提示「本节内容见上一节」。

---

## ✅ 自动检查

`npm run build` 在构建前会自动做两项检查，任何一项失败都会中止构建，Vercel 也就不会部署：

1. **译本版权检查**：不允许包含有版权的译本。
2. **解经校验**：解经文件的 JSON 格式、文件名、节号、经文引用。只有错误会中止构建，提示（`!`）不会。

每次推送到 GitHub 或提交 PR 时，GitHub Actions（`.github/workflows/ci.yml`）还会跑一遍类型检查、解经校验和构建。在仓库的 Actions 页面可以看到结果。

## 🌐 部署

这是一个纯静态站点，`npm run build` 的产物在 `dist/`。

- **Vercel**：直接导入仓库即可。`vercel.json` 已固定构建命令（`npm run build`，含上面的检查）、干净网址（`cleanUrls`）、节号链接重写、单页应用路由回退和缓存头；Node 版本由 `package.json` 的 `engines` 指定为 24。
- **Cloudflare Pages**：构建命令 `npm run build`，输出目录 `dist`；`public/_headers` 已配置缓存头。（节号链接如 `/john/3/16` 在 Cloudflare 上会先载入通用页面再跳到该节，分享卡片显示网站默认信息。）

### 预渲染与 SEO

网站是单页应用，但百度、微信、社交平台的分享卡片基本不运行 JavaScript。所以 `npm run build` 最后会运行 `scripts/prerender.ts`：

- 为 **1189 章、首页、关于页** 各生成一份静态 HTML（如 `dist/john/3.html`），带有标题、简介、canonical、Open Graph / Twitter 分享卡片标签，正文里直接写有经文（和合本 + BSB）和已有的解经（一分钟导读、读者问答、生活应用）。React 启动后会替换成完整的阅读界面。
- 生成 `sitemap.xml` 和 `robots.txt`；找不到的网址使用 `404.html`（照常载入应用，但不让搜索引擎收录）。
- 完整网址前缀按顺序取环境变量 `SITE_URL`，或 Vercel 自动提供的生产域名 `VERCEL_PROJECT_PRODUCTION_URL`。**绑定自己的域名后，建议在 Vercel 的 Environment Variables 里设置 `SITE_URL=https://你的域名`**。本地构建没有这个变量时，只省略需要完整网址的标签和 sitemap。
- 新增或修改解经后，下次部署时页面的标题和简介会自动更新。
- 分享卡片图片是 `public/og.png`，由 `scripts/og/card.html` 生成；改了卡片后运行 `npm run og-image`（需要本机装有 Google Chrome）。

部署后可以把 `https://你的域名/sitemap.xml` 提交到 [Google Search Console](https://search.google.com/search-console) 和 [百度搜索资源平台](https://ziyuan.baidu.com/)，让搜索引擎更快收录。

---

## 🤖 用 AI 生成解经

解经的编写规范在 [docs/commentary-guidelines.md](docs/commentary-guidelines.md)。所有生成方式用的都是这份文档，修改它就会改变以后生成的内容。

不管用哪个 AI，流程都一样：**生成提示词 → 交给 AI → 导入 → 人工审核**。导入时会自动校验，不合格的内容不会保存。

### 还剩哪些章节没写？

```bash
npm run -s commentary:todo                 # 按优先级列出所有还没有解经的章节
npm run -s commentary:todo -- gospels      # 只看某个范围（john、pauline、nt……）
npm run -s commentary:todo -- --next 5     # 接下来该写的 5 章
npm run -s commentary:todo -- --drafts     # 已生成、还没审核的草稿
```

优先级：四福音 → 诗篇、箴言 → 保罗书信 → 创世记、出埃及记 → 其余书卷（按圣经顺序）。

### 方式一：GitHub Copilot（VS Code）

在 Copilot Chat 中切换到 Agent 模式，输入：

```
/commentary
```

然后填写章节：可以写具体章节（如 `john:3`），也可以只写一个数字（如 `3`），让它按优先级自动挑选接下来还没写的 3 章。Copilot 会按 [.github/prompts/commentary.prompt.md](.github/prompts/commentary.prompt.md) 的步骤，自己读取提示词、撰写、导入和校验，直到通过。

### 方式二：任意网页 AI（claude.ai、ChatGPT、Gemini、DeepSeek……）

```bash
npm run -s commentary:prompt -- john:3 | pbcopy
```

这条命令把完整的提示词（解经原则、输出格式、本章经文）复制到剪贴板。粘贴给 AI，等它回复后，复制整段回复，再运行：

```bash
pbpaste | npm run -s commentary:import -- john:3 --model ChatGPT
```

回复里多余的说明文字和代码块标记会被自动去掉。如果校验没通过，终端会打印一段修改要求，直接贴回给 AI，让它重新输出即可。已有草稿时要加 `--force` 才会覆盖；已审核的解经不会被覆盖。

> 建议用你能用到的最强模型，并且每次只生成一章。不同 AI 的质量差别很大，审核时要特别留意事实和经文引用。

### 方式三：Claude API 批量生成（付费，可选）

适合以后要一次生成大量章节的情况。

#### 1. 准备凭据（只需一次）

```bash
brew install anthropics/tap/ant   # 安装 Anthropic 命令行工具
ant auth login                    # 在浏览器中登录 Claude Console；也可以改为设置 ANTHROPIC_API_KEY
```

API 按用量计费，费用记在 Claude Console 账户上，和 claude.ai 的订阅是分开的。

#### 2. 生成草稿

```bash
npm run commentary:generate -- john:3              # 直接生成一章，几分钟内完成
npm run commentary:generate -- john:1-5 --dry-run  # 只列出将要生成的章节，不调用 API
npm run commentary:generate -- gospels --batch     # 批处理：价格减半，通常 1 小时内完成
npm run commentary:generate -- --collect           # 取回已完成的批处理结果
```

- 目标写法：`john`、`john:3`、`john:1-5`，或分组 `gospels`（四福音）、`wisdom`（诗篇、箴言）、`pauline`（保罗书信）、`torah`（创世记、出埃及记）、`ot`、`nt`、`all`。
- 已有草稿的章节默认跳过，加 `--force` 重新生成；**已审核的章节不会被覆盖**。
- 默认模型 `claude-opus-5-5`，effort `high`，可用 `--model`、`--effort` 调整。
- 每章生成后会自动校验；节号或经文引用有错时会自动重试一次，仍有问题的会列出来，需要人工修正。

### 校验与审核（所有方式通用）

```bash
npm run commentary:validate                        # 校验全部解经，并显示覆盖率和审核进度
npm run commentary:review -- john:3 --by 林弟兄    # 人工审核后标记为「已审核」
npm run commentary:review -- john:3 --unreview     # 撤回为草稿
```

校验会检查：数据结构、节号是否在本章、引用的「书卷 章:节」是否真实存在、id 重复、空字段、中英文放错位置、数量和长度。

网站上，草稿会显示「AI 生成草稿，尚未审核」，已审核的显示审核人和日期；章节选择器里用黄点（草稿）和绿点（已审核）标出哪些章已有解经。

### 审核页面（推荐，不用碰 JSON）

```bash
npm run dev
# 浏览器打开 http://localhost:5173/review
```

- 左边是章节列表（黄色 = 草稿，绿色 = 已审核），中间对照和合本 + BSB 经文，右边可以直接修改每一段中英文、增删问答和注释、改关联节号。
- 右上角填一次审核人名字，浏览器会记住。改完点 **保存**（仍是草稿）或 **通过审核**（标记为已审核，记下审核人和日期，可加备注）；已审核的可以 **撤回为草稿**。
- 保存前会跑和 `commentary:validate` 一样的校验，有错误时不会写入文件，并告诉你哪里要改。审核通过后会提示「下一章待审核」。
- 修改直接写回 `public/data/commentaries/`，之后像平常一样提交到 GitHub 即可上线。
- 这个页面和它的接口（`scripts/review_server.ts`）只在 `npm run dev` 时存在，并且只接受本机访问；线上网站和构建产物里都没有。

### 读者反馈

解经里每个问答、亮点、注释、导读和生活启发旁边都有一个小小的「有问题？」，底部还有「发现本章解经有错误？告诉我们」。点开后会打开 GitHub 的新建 Issue 页面，标题和正文已经填好章节、位置和原文，读者只要写哪里不对。你在仓库的 Issues 里逐条处理即可。链接的生成在 `src/lib/feedback.ts`，想换成邮箱或表单时改那里和 `src/content/about.ts` 的 `FEEDBACK_URL`。

---

## ✍️ 如何手动添加新章节的解经内容？

项目架构采用**数据驱动设计**，解经内容与经文原文完全解耦，您可以随时一个章节一个章节轻松添加：

### 方法一：使用自动化脚手架脚本（推荐）
在终端运行：
```bash
python3 scripts/new_commentary.py <书卷ID> <章节号>
```
例如：
```bash
# 为创世记第 2 章创建解经
python3 scripts/new_commentary.py genesis 2

# 为马太福音第 5 章（登山宝训）创建解经
python3 scripts/new_commentary.py matthew 5
```
脚本会在 `public/data/commentaries/` 目录下生成标准结构的 JSON 文件，打开直接填写内容即可，保存后刷新网页即刻生效！

### 方法二：直接添加 JSON 文件
在 `public/data/commentaries/` 目录下新建文件 `{bookId}_{chapter}.json`（例如 `genesis_1.json`, `john_1.json`）。

文件格式参考：
```json
{
  "bookId": "genesis",
  "chapter": 1,
  "title": { "zh": "章节标题", "en": "Chapter Title" },
  "subtitle": { "zh": "一句话副标题", "en": "Subtitle" },
  "readingTime": "3 min",
  "funOverview": { "zh": "一分钟通俗导读", "en": "1-Minute Tour" },
  "qaList": [
    {
      "id": "q1",
      "question": { "zh": "常见疑惑问题？", "en": "Question?" },
      "answer": { "zh": "生动解答...", "en": "Answer..." },
      "relatedVerses": [3, 14],
      "tag": { "zh": "趣味问答", "en": "Fun Fact" }
    }
  ],
  "keyHighlights": [
    {
      "id": "h1",
      "verses": [1],
      "title": { "zh": "核心重点标题", "en": "Highlight Title" },
      "note": { "zh": "重点解析...", "en": "Explanation..." },
      "badge": { "zh": "金句精读", "en": "Key Verse" }
    }
  ],
  "lifeTakeaway": {
    "zh": "现代生活共鸣...",
    "en": "Application for modern life..."
  }
}
```

---

## 📂 项目结构概览

```
bible/
├── public/
│   └── data/
│       ├── books.json                  # 66卷圣经的标准中英元数据
│       ├── translations.json           # 当前生成包含的译本列表
│       ├── bible/                      # 66卷圣经经文分块（默认：和合本 + BSB）
│       │   ├── genesis.json
│       │   ├── exodus.json
│       │   └── ...
│       └── commentaries/               # 章节解经 (Q&A、亮点、生活思考)
│           ├── genesis_1.json          # 创世记第 1 章示范解经
│           ├── john_1.json             # 约翰福音第 1 章示范解经
│           └── ...
├── src/
│   ├── components/                     # 前端交互组件 (阅读器、解经面板、书卷章节弹窗等)
│   ├── content/about.ts                # 「关于本站」页面的文字（信仰立场、审核流程等）
│   ├── review/ReviewPage.tsx           # 本地审核页面 /review（不会打包到线上）
│   ├── lib/                            # 路由 (router.ts)、本地存储 (storage.ts) 等工具
│   ├── services/                       # 圣经数据与解经异步加载服务
│   ├── types/                          # TypeScript 规范
│   ├── App.tsx                         # 主应用
│   └── index.css                       # 样式与排版
├── .github/
│   ├── copilot-instructions.md         # 给 Copilot 的项目说明
│   └── prompts/commentary.prompt.md    # Copilot 的 /commentary 提示词
├── docs/
│   └── commentary-guidelines.md        # 解经编写原则（也是 AI 的系统提示词）
└── scripts/
    ├── process_bible.py                # 圣经经文预处理脚本（译本登记表在这里）
    ├── check_licenses.mjs              # 构建前的译本版权检查
    ├── prerender.ts                    # 构建后预渲染每章 HTML、sitemap、robots.txt
    ├── review_server.ts                # 本地审核页面的接口（只在 npm run dev 时启用）
    ├── og/                             # 分享卡片 card.html 与生成脚本
    ├── generate_commentary.ts          # 用 Claude 批量生成解经草稿
    ├── validate_commentary.ts          # 校验解经 + 进度汇总
    ├── prompt_commentary.ts            # 生成给任意 AI 用的提示词
    ├── import_commentary.ts            # 导入 AI 返回的 JSON（自动校验）
    ├── todo_commentary.ts              # 查看还缺哪些章节 / 待审核草稿
    ├── review_commentary.ts            # 标记审核状态
    ├── lib/commentary.ts               # 解经数据结构与校验规则（共用）
    └── new_commentary.py               # 新章节解经脚手架工具
```
