// 构建前检查：如果 public/data 里含有有版权的译本，阻止生产构建，避免误部署。
// 本地确实需要时可以用 ALLOW_LICENSED=1 npm run build 跳过。
import { readFileSync } from 'node:fs';

const translations = JSON.parse(readFileSync('public/data/translations.json', 'utf-8'));
const licensed = translations.filter((t) => t.licensed);

if (licensed.length && process.env.ALLOW_LICENSED !== '1') {
  console.error(
    `\n✋ 构建已停止：public/data 中包含有版权的译本 (${licensed.map((t) => t.id).join(', ')})。\n` +
      '   公开部署前请运行 `python3 scripts/process_bible.py` 只生成公有领域译本。\n' +
      '   仅本地自用可设置 ALLOW_LICENSED=1 跳过此检查。\n',
  );
  process.exit(1);
}
console.log(`✓ 译本授权检查通过：${translations.map((t) => t.id).join(', ')}`);
