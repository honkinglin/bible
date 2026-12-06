/**
 * 为某一章生成一份完整的提示词（解经原则 + 输出格式 + 本章经文），
 * 复制给任何 AI（Copilot、claude.ai、ChatGPT、Gemini、DeepSeek……）即可。
 *
 *   npm run -s commentary:prompt -- john:3 | pbcopy     # 复制到剪贴板（macOS）
 *   npm run -s commentary:prompt -- john:3 > prompt.md  # 保存到文件
 *
 * AI 返回 JSON 后，用 commentary:import 导入（见 import_commentary.ts）。
 */
import { buildStandalonePrompt, resolveTargets } from './lib/commentary.ts';

const targets = process.argv.slice(2).filter((a) => !a.startsWith('-'));
try {
  const refs = resolveTargets(targets);
  if (refs.length !== 1) {
    throw new Error(
      refs.length ? `一次只能生成一章的提示词（你选了 ${refs.length} 章），例如: john:3` : '请指定一章，例如: npm run -s commentary:prompt -- john:3',
    );
  }
  process.stdout.write(buildStandalonePrompt(refs[0]) + '\n');
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
}
