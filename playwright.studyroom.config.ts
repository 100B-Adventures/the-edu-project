import { defineConfig, devices } from '@playwright/test';

/** 스터디룸 교무실 실서버 시험 전용 설정. 서버는 따로 띄운다(E2E_BASE_URL). */
export default defineConfig({
  testDir: './e2e',
  testMatch: /mvp-h-studyroom-(office|flows|probe)\.spec\.ts/,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 45_000 },
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:3099',
    ...devices['Desktop Chrome'],
  },
});
