import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const app = join(process.cwd(), 'src/app');

describe('C8 로그인 화면 자리', () => {
  it('C8-1 로그인 페이지는 (auth) 레이아웃 밖에 있어 이미 로그인한 사람의 redirect 를 레이아웃이 버리지 않는다', () => {
    expect(existsSync(join(app, '(login)/login/page.tsx'))).toBe(true);
    expect(existsSync(join(app, '(auth)/login/page.tsx'))).toBe(false);
  });
});
