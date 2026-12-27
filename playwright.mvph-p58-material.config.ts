import { defineConfig, devices } from '@playwright/test';

// 58일 자료 칸 렌더 높이 시험: API 를 모두 가짜로 넣어 계정·백엔드 없이 돈다(헤드리스).
// E2E_BASE_URL 을 주면 이미 떠 있는 화면에 붙고, 없으면 오독공 화면을 켠 개발 서버를 띄운다.
const port = process.env.E2E_WEB_PORT ?? '3130';
const external = process.env.E2E_BASE_URL?.trim();
const baseURL = external || `http://127.0.0.1:${port}`;
// setAuthCookie 가 이 값을 읽는다.
process.env.E2E_BASE_URL = baseURL;

export default defineConfig({
  testDir: './e2e',
  testMatch: /mvph-p58-material\.spec\.ts/,
  timeout: 300_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results-mvph-p58-material',
  expect: { timeout: 120_000 },
  use: { baseURL, headless: true, ...devices['Desktop Chrome'] },
  webServer: external
    ? undefined
    : {
        command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
        url: baseURL,
        timeout: 600_000,
        reuseExistingServer: false,
        env: {
          NEXT_PUBLIC_MVPH_SLICE1: 'on',
          NEXT_PUBLIC_MVPH_SHELL: 'on',
          // 서버 쪽 호출도 밖으로 나가지 않게 닫힌 로컬 포트로 둔다.
          BACKEND_API_URL: 'http://127.0.0.1:9/api',
          NEXT_PUBLIC_BACKEND_API_URL: 'http://127.0.0.1:9/api',
        },
      },
});
