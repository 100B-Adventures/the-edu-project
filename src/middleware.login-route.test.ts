import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { config } from './middleware';

describe('C8 로그인 화면 자리 이동과 미들웨어', () => {
  it('C8-9 라우트 그룹은 주소에 안 나온다: /login 은 공개 경로이고 미들웨어 대상(matcher)도 아니다', () => {
    expect(config.matcher).not.toContain('/login');
    const app = join(process.cwd(), 'src/app');
    expect(existsSync(join(app, '(login)/login/page.tsx'))).toBe(true);
    // 회원가입은 (auth) 에 남아 /register 주소가 그대로다.
    expect(existsSync(join(app, '(auth)/register/page.tsx'))).toBe(true);
  });
});
