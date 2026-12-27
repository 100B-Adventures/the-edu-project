import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = (name: string) =>
  readFileSync(join(process.cwd(), 'src/styles', name), 'utf8');

/** 시안 v3.1.13 _shell.css: --acc #e24a1b(강조), --acc-deep #b8380f(단추·켜진 글자). QA C1. */
describe('odok-cta 토큰 (시안 --acc / --acc-deep 분리)', () => {
  it('CTA-1 시안 두 색 값이 그대로 있다', () => {
    const g = css('globals.css');
    expect(g).toMatch(/--odok-acc:\s*#e24a1b;/);
    expect(g).toMatch(/--odok-acc-deep:\s*#b8380f;/);
  });

  it('CTA-2 기본 odok-cta 는 orange-9(공개 화면 옛 시안 #d13800)', () => {
    expect(css('globals.css')).toMatch(
      /--color-odok-cta:\s*var\(--orange-9\);/
    );
  });

  it('CTA-3 학생·선생님 셸은 odok-cta=acc-deep, orange-9=acc 로 나눈다', () => {
    const shell = css('mvp-h-shell.css');
    const block = shell.match(
      /\[data-odok-shell\]\[data-private-role='student'\],[^{]*ROLE_TEACHER'\]\s*\{([^}]*)\}/
    );
    expect(block).not.toBeNull();
    expect(block![1]).toMatch(/--color-odok-cta:\s*var\(--odok-acc-deep\);/);
    expect(block![1]).toMatch(/--color-orange-9:\s*var\(--odok-acc\);/);
    expect(shell).not.toMatch(/--color-orange-9:\s*var\(--odok-acc-deep\)/);
  });

  it('CTA-4 공개 홈은 단추 #b8380f·강조 #e24a1b, 커뮤니티·고민상담은 강조만 #e24a1b', () => {
    const shell = css('mvp-h-shell.css');
    const home = shell.match(/body:has\(\[data-odok-home\]\)\s*\{([^}]*)\}/);
    expect(home![1]).toMatch(/--color-odok-cta:\s*var\(--odok-acc-deep\)/);
    expect(home![1]).toMatch(/--color-orange-9:\s*var\(--odok-acc\)/);
    const acc = shell.match(/body:has\(\[data-odok-accent\]\)\s*\{([^}]*)\}/);
    expect(acc![1]).toMatch(/--color-orange-9:\s*var\(--odok-acc\)/);
    expect(acc![1]).not.toMatch(/odok-cta/);
  });

  it('CTA-5 비회원 /level 은 단추만 #b8380f 로 바꾼다', () => {
    const level = css('mvp-h-shell.css').match(
      /body:has\(\[data-odok-level\]\)\s*\{([^}]*)\}/
    );
    expect(level![1]).toMatch(/--color-odok-cta:\s*var\(--odok-acc-deep\)/);
  });
});
