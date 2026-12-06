/**
 * 读者反馈：生成一个预先填好内容的 GitHub Issue 链接。
 * 读者点「有问题？」后打开 GitHub 的新建 Issue 页面，标题和正文已经写好章节、位置和原文，只需补充哪里不对。
 * 想换成别的反馈渠道（邮箱、表单），改这个文件和 src/content/about.ts 里的 FEEDBACK_URL 即可。
 */
import { FEEDBACK_URL } from '../content/about';
import type { CommentaryStatus } from '../types/commentary';
import type { UiLang } from '../types/bible';

export interface FeedbackTarget {
  bookId: string;
  bookName: string;
  chapter: number;
  status: CommentaryStatus;
  /** 反馈的位置，例如「读者问答 q2」 */
  section: string;
  /** 被反馈的原文（会截断） */
  quote?: string;
}

const MAX_QUOTE = 300;

function clip(s: string) {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > MAX_QUOTE ? `${t.slice(0, MAX_QUOTE)}…` : t;
}

/** 不传 target 时是一般性的反馈（例如关于页的按钮） */
export function feedbackUrl(target: FeedbackTarget | null, lang: UiLang): string {
  const zh = lang === 'zh';
  const params = new URLSearchParams();
  if (target) {
    const page = `${window.location.origin}/${target.bookId}/${target.chapter}`;
    params.set('title', `${zh ? '[解经反馈]' : '[Feedback]'} ${target.bookName} ${target.chapter} · ${target.section}`);
    params.set(
      'body',
      [
        `**${zh ? '章节' : 'Chapter'}**：${target.bookName} ${target.chapter}（${page}）`,
        `**${zh ? '位置' : 'Section'}**：${target.section}`,
        `**${zh ? '解经状态' : 'Status'}**：${target.status === 'reviewed' ? (zh ? '已审核' : 'Reviewed') : zh ? 'AI 草稿' : 'AI draft'}`,
        ...(target.quote ? ['', `> ${clip(target.quote)}`] : []),
        '',
        `### ${zh ? '哪里有问题？' : 'What is wrong?'}`,
        zh ? '<!-- 请写下你觉得不准确、有误或不妥当的地方 -->' : '<!-- What seems inaccurate, mistaken, or inappropriate? -->',
        '',
        '',
        `### ${zh ? '你的建议或依据（可选）' : 'Suggestion or sources (optional)'}`,
        zh ? '<!-- 例如相关经文、参考资料 -->' : '<!-- e.g. related passages, references -->',
        '',
      ].join('\n'),
    );
  }
  const query = params.toString();
  return `${FEEDBACK_URL}/new${query ? `?${query}` : ''}`;
}
