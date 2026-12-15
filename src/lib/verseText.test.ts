import { describe, expect, it } from 'vitest';
import { balanceQuotes, standaloneVerseText, tidySpaces } from './verseText';

describe('balanceQuotes', () => {
  it('keeps matched Chinese quotes and drops stray ones', () => {
    expect(balanceQuotes('耶稣说：「我就是道路。」')).toBe('耶稣说：「我就是道路。」');
    expect(balanceQuotes('耶和华必为你们争战。」')).toBe('耶和华必为你们争战。');
    expect(balanceQuotes('耶稣对她说：「复活在我')).toBe('耶稣对她说：复活在我');
  });

  it('keeps apostrophes that are not quotes', () => {
    expect(balanceQuotes('God’s love')).toBe('God’s love');
    expect(balanceQuotes('‘He will wipe away every tear,’ and')).toBe('‘He will wipe away every tear,’ and');
  });

  it('pairs straight double quotes by position', () => {
    expect(balanceQuotes('He said, "Peace be with you."')).toBe('He said, "Peace be with you."');
    expect(balanceQuotes('you need only to be still."')).toBe('you need only to be still.');
    expect(balanceQuotes('For no word from God will ever fail. "')).toBe('For no word from God will ever fail.');
    expect(balanceQuotes('Jesus said to her, "I am the resurrection')).toBe('Jesus said to her, I am the resurrection');
  });

  it('trims surrounding whitespace, including the ideographic space', () => {
    expect(balanceQuotes('　 起初 ')).toBe('起初');
  });
});

describe('standaloneVerseText', () => {
  it('removes CUV supplied-word brackets and line-break spaces in Chinese', () => {
    expect(standaloneVerseText('我虽然行过死荫的[幽]谷， 也不怕遭害。', 'zh')).toBe('我虽然行过死荫的幽谷，也不怕遭害。');
    expect(standaloneVerseText('起初，　神创造天地。', 'zh')).toBe('起初，神创造天地。');
  });

  it('ends an unfinished sentence with an ellipsis', () => {
    expect(standaloneVerseText('爱是不自夸，不张狂，', 'zh')).toBe('爱是不自夸，不张狂……');
    expect(standaloneVerseText('it is the gift of God,', 'en')).toBe('it is the gift of God…');
    expect(standaloneVerseText('purpose under heaven:', 'en')).toBe('purpose under heaven…');
  });

  it('leaves a finished sentence alone', () => {
    expect(standaloneVerseText('We love because He first loved us.', 'en')).toBe('We love because He first loved us.');
  });
});

describe('tidySpaces', () => {
  it('removes CUV poetry line-break spaces and the space before 神 in Chinese', () => {
    expect(tidySpaces('我知道我的救赎主活着， 末了必站立在地上。', 'zh')).toBe('我知道我的救赎主活着，末了必站立在地上。');
    expect(tidySpaces('起初，\u3000神创造天地。', 'zh')).toBe('起初，神创造天地。');
  });

  it('collapses runs of whitespace in English', () => {
    expect(tidySpaces('  The LORD is my shepherd;\n I shall  not want. ', 'en')).toBe('The LORD is my shepherd; I shall not want.');
  });
});
