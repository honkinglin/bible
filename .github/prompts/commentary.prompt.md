---
description: 为指定章节撰写中英双语解经草稿，并导入、校验
mode: agent
---

# 撰写解经草稿

要处理的章节：${input:target:填章节如 john:3、john:1-3；或填数字如 3，表示按优先级自动选下 3 章}

**先确定章节：**

- 如果上面填的是章节（如 `john:3`、`john:1-3`），就处理这些章节。
- 如果填的是一个数字 N，运行 `npm run -s commentary:todo -- --next N`，它会按优先级输出接下来还没有解经的 N 章（如 `matthew:1 matthew:2 matthew:3`），处理这些章节。
- 如果没填或看不懂，默认按数字 3 处理。
- 开始前先告诉用户你要处理哪几章。

然后逐章完成下面的步骤。有多章时一章一章做，做完一章再做下一章。

1. 在终端运行 `npm run -s commentary:prompt -- <书卷id>:<章>`（例如 `npm run -s commentary:prompt -- john:3`），**完整阅读**它的输出。输出里有本站的解经原则、要求的 JSON 格式和本章经文（和合本 + BSB）。这些就是你写作的全部要求，请严格遵守，尤其是「准确性要求」。
2. 按要求撰写这一章的解经，把 JSON 写入 `.commentary-tmp/<书卷id>_<章>.json`（只写 JSON 本身）。
3. 运行 `npm run -s commentary:import -- <书卷id>:<章> --file .commentary-tmp/<书卷id>_<章>.json --model "GitHub Copilot"`。
   - 如果该章已有草稿，命令会提示加 `--force`。只有用户明确要求重写时才加。
   - 如果显示「校验未通过」或「结构不符合要求」，根据列出的问题修改 JSON 文件，再运行一次导入，直到成功。
4. 导入成功后告诉用户：保存了哪一章、有哪些提示（`!` 开头的行）。

全部做完后，运行 `npm run -s commentary:todo -- --next 3`，告诉用户下一批可以写哪几章。

规则：

- 不要直接编辑 `public/data/commentaries/` 里的文件，一律通过导入命令保存。
- 绝不修改状态为 `reviewed`（已审核）的解经。
- 不要修改 `docs/commentary-guidelines.md`、脚本或网站代码，除非用户要求。
- 没把握的历史细节、原文词义宁可不写，不要编造。
