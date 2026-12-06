# 项目说明（给 GitHub Copilot）

这是「圣经微光」中英双语读经网站：Vite + React + TypeScript + Tailwind 的纯静态站点。

- 经文数据在 `public/data/bible/<书卷id>.json`，由 `scripts/process_bible.py` 生成，不要手改。默认译本是和合本（`zh_cuv`）和 BSB（`en_bsb`），都是公有领域。不要加入有版权的译本。
- 解经数据在 `public/data/commentaries/<书卷id>_<章>.json`，编写规范在 `docs/commentary-guidelines.md`。
- 撰写解经请使用提示词文件 `.github/prompts/commentary.prompt.md`（在 Chat 里输入 `/commentary`）；修改已有解经用 `.github/prompts/revise-commentary.prompt.md`（`/revise-commentary`）。都通过 `npm run commentary:import` 保存，不要直接编辑解经文件。
- 想知道还有哪些章节没有解经：`npm run -s commentary:todo`（全部，按优先级）、`npm run -s commentary:todo -- --next 5`（接下来 5 章）。
- 提交前请确认 `npm run build` 能通过：构建会校验所有解经文件，有错误时 Vercel 不会部署，GitHub Actions 也会报错。
- 改完代码后运行 `npm run typecheck` 和 `npm run build`；改完解经后运行 `npm run commentary:validate`。
