import { defineConfig, devices } from '@playwright/test';

// 올리기 경로 실서버 E2E: 이미 떠 있는 프론트(E2E_BASE_URL)와 apidev 백엔드에 스테이징 스모크 계정으로 붙는다.
export default defineConfig({
  testDir: './e2e',
  testMatch: /mvph-qa1-upload\.spec\.ts/,
  timeout: 300_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results-mvph-upload',
  expect: { timeout: 90_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3101',
    headless: true,
    ...devices['Desktop Chrome'],
  },
});
