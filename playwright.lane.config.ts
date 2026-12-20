import { defineConfig } from '@playwright/test';

import base from './playwright.config';

// 레인 서버(127.0.0.13)를 localhost 로 보이게 한다: R2·API 의 CORS Origin 이 http://localhost:3000 만 허용한다.
export default defineConfig({
  ...base,
  use: {
    ...base.use,
    baseURL: 'http://localhost:3000',
    launchOptions: {
      args: ['--host-resolver-rules=MAP localhost 127.0.0.13'],
    },
  },
});
