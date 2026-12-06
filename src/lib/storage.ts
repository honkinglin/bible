import { useEffect, useState } from 'react';

const PREFIX = 'bible-insights:';

export function readStored<T>(key: string, fallback: T, isValid?: (v: unknown) => v is T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (isValid && !isValid(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 隐私模式或存储已满时静默忽略
  }
}

/** 和 useState 一样，但会把值保存到 localStorage，下次打开自动恢复 */
export function usePersistentState<T>(key: string, fallback: T, isValid?: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(() => readStored(key, fallback, isValid));
  useEffect(() => writeStored(key, value), [key, value]);
  return [value, setValue] as const;
}

export const oneOf =
  <T extends string>(...options: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === 'string' && (options as readonly string[]).includes(v);

export const isString = (v: unknown): v is string => typeof v === 'string';
export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
