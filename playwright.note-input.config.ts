import { defineConfig, devices } from '@playwright/test';

/** 노트 펜·손가락·사진 실입력 시험 전용 설정. 서버는 따로 띄운다(E2E_BASE_URL). */
export default defineConfig({
  testDir: './e2e',
  testMatch: /mvph-(note|solve)-input\.spec\.ts/,
  workers: 1,
  timeout: 900_000,
  expect: { timeout: 60_000 },
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:3099',
    ...devices['Desktop Chrome'],
  },
});
