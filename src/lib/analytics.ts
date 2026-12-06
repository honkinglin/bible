/**
 * 访问统计：Vercel Web Analytics。不用 cookie，不识别个人，只统计每个页面被打开的次数，
 * 用来了解大家在读哪些书卷、哪些章节最需要先写解经。
 * 只在 Vercel 上生效；部署到别处时脚本加载失败，不影响网站。
 */
import { type BeforeSendEvent } from '@vercel/analytics';

let lastPath = '';

/**
 * Custom beforeSend middleware for Vercel Analytics.
 * Normalizes URLs to avoid duplicate tracking when verse numbers change.
 */
export function beforeSendMiddleware(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url);
  // 点选某一节会改动网址（/john/3/16），统计时都算作同一章，也不重复计数
  url.pathname = url.pathname.replace(/^(\/[a-z0-9-]+\/\d+)\/\d+$/, '$1');
  url.search = '';
  url.hash = '';
  if (url.pathname === lastPath) return null;
  lastPath = url.pathname;
  return { ...event, url: url.toString() };
}
