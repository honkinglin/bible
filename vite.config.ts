import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // 端口被占用时自动顺延；也可以用 PORT 环境变量指定
    port: Number(process.env.PORT) || 5173,
    host: true,
    allowedHosts: true,
  },
});
