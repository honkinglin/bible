import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { reviewServer } from './scripts/review_server.ts';

export default defineConfig({
  // reviewServer 只在 npm run dev 时生效：本地审核页面 /review 用它读写解经文件
  plugins: [react(), reviewServer()],
  server: {
    // 端口被占用时自动顺延；也可以用 PORT 环境变量指定
    port: Number(process.env.PORT) || 5173,
    host: true,
    allowedHosts: true,
  },
});
