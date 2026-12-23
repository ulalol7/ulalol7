import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // 상대 경로로 빌드해서 어느 주소(하위 경로, Claude 아티팩트)에서도 동작하게 한다.
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    setupFiles: ['./src/test-setup.ts'],
  },
});
