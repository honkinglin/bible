/**
 * 把一两节经文单独拿出来展示（分享图、首页今日经文）时用的文字整理。
 * 单独的一节常常只有半个引号（引语从上一节开始，或到下一节才结束），句子也可能没说完。
 */

const PAIRS: Record<string, string> = { '「': '」', '『': '』', '“': '”', '‘': '’' };
const CLOSERS = new Set(Object.values(PAIRS));

/** 去掉没有配对的引号；英文的 ’ 也用作撇号（God’s），只在前面有对应的 ‘ 时才当作引号 */
export function balanceQuotes(text: string): string {
  const chars = [...text];
  const drop = new Set<number>();
  const stack: { ch: string; i: number }[] = [];
  chars.forEach((ch, i) => {
    if (PAIRS[ch]) stack.push({ ch, i });
    else if (CLOSERS.has(ch)) {
      const top = stack[stack.length - 1];
      if (top && PAIRS[top.ch] === ch) stack.pop();
      else if (ch !== '’') drop.add(i);
    }
  });
  stack.forEach(({ i }) => drop.add(i));

  // 直引号 " 不分左右：前面是空白、开头或 ( 的当作开引号，其余当作闭引号
  const open: number[] = [];
  chars.forEach((ch, i) => {
    if (ch !== '"') return;
    if (i === 0 || /[\s(—]/.test(chars[i - 1])) open.push(i);
    else if (open.length) open.pop();
    else drop.add(i);
  });
  open.forEach((i) => drop.add(i));

  return chars
    .filter((_, i) => !drop.has(i))
    .join('')
    .replace(/^[\s　]+/, '')
    .replace(/\s+$/, '');
}

/**
 * 整理空白：和合本的诗歌体用空格表示换行，「　神」前面有一个全角空格（表示尊敬），
 * 单独展示时中文去掉所有空格，英文把连续空白合成一个空格。
 */
export function tidySpaces(text: string, lang: 'zh' | 'en'): string {
  const t = text.replace(/\u3000/g, ' ');
  return lang === 'zh' ? t.replace(/\s+/g, '') : t.replace(/\s+/g, ' ').trim();
}

/** 整理成可以单独展示的一段：去掉和合本表示原文没有的 [ ]、整理空白、去掉落单的引号、句子没说完时以省略号结尾 */
export function standaloneVerseText(text: string, lang: 'zh' | 'en'): string {
  const t = balanceQuotes(tidySpaces(text.replace(/[[\]]/g, ''), lang));
  if (lang === 'zh') return t.replace(/[，；、：—]+$/, '……');
  return t.replace(/\s*[,;:—–-]+$/, '…');
}
