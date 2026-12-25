import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
    globals: true,
    // CI 서버에서 CI 3개가 겹치면 4초를 넘긴 시험이 15~46개다(#942·#944). 기본 5초로는 통과할 시험이 시간 초과가 된다.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    exclude: ['**/node_modules/**', 'e2e/**'],
  },
  define: {
    'process.env.NEXT_PUBLIC_BASE_URL': JSON.stringify(
      'http://localhost/mock-api'
    ),
    // 테스트 환경용 백엔드 API URL 설정
    // 실제 서버가 필요 없음 (MSW mock 서버 사용)
    // 빌드 시 환경 변수 체크를 통과하기 위한 더미 값
    'process.env.NEXT_PUBLIC_BACKEND_API_URL': JSON.stringify(
      'http://localhost:8080'
    ),
    'process.env.BACKEND_API_URL': JSON.stringify('http://localhost:8080'),
  },
});
