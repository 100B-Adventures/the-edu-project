import { defineConfig, devices } from '@playwright/test';

// R13 흐름 시험: 이미 떠 있는 프론트(E2E_BASE_URL)에 스테이징 스모크 계정으로 붙는다(헤드리스).
export default defineConfig({
  testDir: './e2e',
  testMatch: /mvph-r13-.*\.spec\.ts/,
  timeout: 420_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results-mvph-r13',
  expect: { timeout: 60_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3231',
    headless: true,
    ...devices['Desktop Chrome'],
  },
});
