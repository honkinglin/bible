import { defineConfig } from 'vitest/config';

// 单元测试：默认在 Node 里跑；需要 window / localStorage 的测试文件在开头写 // @vitest-environment jsdom
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
  },
});
