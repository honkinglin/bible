import { calendarDay, localDate } from './readingPlan';

/** 今天该显示第几段「今日经文」：按本地日期每天换一段，同一天所有人看到的都一样 */
export function dailyIndex(count: number, today = localDate()): number {
  if (count <= 0) return -1;
  const day = calendarDay('2026-01-01', today);
  return ((day % count) + count) % count;
}
