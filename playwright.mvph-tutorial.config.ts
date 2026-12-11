import { defineConfig, devices } from '@playwright/test';

// 튜토리얼 세 폭 흐름: 배포된 화면 주소(E2E_BASE_URL)에 폭마다 새 학생 계정으로 붙는다(헤드리스). 값은 환경변수로만 받는다.
export default defineConfig({
  testDir: './e2e',
  testMatch: /mvph-tutorial-.*\.spec\.ts/,
  timeout: 900_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results-mvph-tutorial',
  expect: { timeout: 60_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL,
    headless: true,
    ...devices['Desktop Chrome'],
  },
});
