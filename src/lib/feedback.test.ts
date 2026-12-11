// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FEEDBACK_URL } from '../content/about';
import { feedbackUrl } from './feedback';

const target = { bookId: 'john', bookName: '约翰福音', chapter: 3, section: '读者问答 q2' };

describe('feedbackUrl', () => {
  it('links to a blank new issue when there is no target', () => {
    expect(feedbackUrl(null, 'zh')).toBe(`${FEEDBACK_URL}/new`);
  });

  it('prefills the title and body with the chapter and section', () => {
    const url = new URL(feedbackUrl(target, 'zh'));
    expect(url.origin + url.pathname).toBe(`${FEEDBACK_URL}/new`);
    expect(url.searchParams.get('title')).toBe('[解经反馈] 约翰福音 3 · 读者问答 q2');
    const body = url.searchParams.get('body')!;
    expect(body).toContain(`${window.location.origin}/john/3`);
    expect(body).toContain('哪里有问题？');
    expect(body).not.toContain('> ');
  });

  it('uses English labels for the English interface', () => {
    const url = new URL(feedbackUrl({ ...target, bookName: 'John' }, 'en'));
    expect(url.searchParams.get('title')).toBe('[Feedback] John 3 · 读者问答 q2');
    expect(url.searchParams.get('body')).toContain('What is wrong?');
  });

  it('quotes the text, collapsing whitespace and clipping long quotes', () => {
    const quote = `第一行\n\n  第二行${'长'.repeat(400)}`;
    const body = new URL(feedbackUrl({ ...target, quote }, 'zh')).searchParams.get('body')!;
    const line = body.split('\n').find((l) => l.startsWith('> '))!;
    expect(line.startsWith('> 第一行 第二行')).toBe(true);
    expect(line.endsWith('…')).toBe(true);
    expect(line.length).toBe(2 + 300 + 1);
  });
});
