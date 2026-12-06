---
description: 按要求修改某一章已有的解经（例如处理读者反馈），并导入、校验
mode: agent
---

# 修改已有解经

要修改的章节：${input:target:例如 john:3}

要改什么：${input:request:例如「第 2 个问答的回答太绝对，改得更平衡」，或者直接贴上读者反馈 Issue 的内容}

步骤：

1. 读取现有的解经文件 `public/data/commentaries/<书卷id>_<章>.json`。
2. 运行 `npm run -s commentary:prompt -- <书卷id>:<章>`，**完整阅读**输出里的解经原则、JSON 格式和本章经文。修改后的内容仍要符合这些要求，尤其是「准确性要求」。
3. 先用一两句话告诉用户你打算怎么改。如果要求不清楚，或者读者反馈其实没有问题（比如只是解读角度不同），说明理由并询问用户是否还要修改。
4. 只修改和要求有关的部分，其余内容保持原样。把完整的 JSON（不含 `bookId`、`chapter`、`generatedBy`）写入 `.commentary-tmp/<书卷id>_<章>.json`。
5. 运行 `npm run -s commentary:import -- <书卷id>:<章> --file .commentary-tmp/<书卷id>_<章>.json --model "GitHub Copilot" --force`。校验没通过时按提示修改，再导入一次，直到成功。
6. 告诉用户改了哪些地方（列出修改前后的要点）。

规则：

- 不要直接编辑 `public/data/commentaries/` 里的文件，一律通过导入命令保存。
- 经文本身（`public/data/bible/`）绝不修改。
- 遇到有争议的问题，按解经原则公平介绍不同观点，不要为了迎合某条反馈而只留一种说法。
- 没把握的历史细节、原文词义宁可不写，不要编造。
