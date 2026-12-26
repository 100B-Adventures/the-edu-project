import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

// jsdom 은 배치를 계산하지 않아 규칙이 있는지만 본다. 실제 위치는 브라우저에서 폭 390 으로 잰다.
const squeeze = (text: string) => text.replace(/\s+/g, '');
const css = squeeze(readFileSync('src/styles/mvp-h-shell.css', 'utf8'));
const TAB = "[data-testid='public-tab-bar']";

describe('공개 하단 탭 위치', () => {
  test('T-TAB-1 본문이 짧아도 탭이 화면 아래에 오게 본문 최소 높이를 둔다', () => {
    expect(css).toContain(
      squeeze(
        `[data-root-content]:has(+ ${TAB}) { min-height: calc(100dvh - var(--spacing-header-height) - var(--spacing-odok-tabbar-height) - env(safe-area-inset-bottom)); }`
      )
    );
  });

  test('T-TAB-2 흐름 안의 탭에는 body 아래 여백을 두지 않는다(끝에서 탭이 떠 고정 막대를 덮지 않게)', () => {
    expect(css).toContain(
      squeeze(
        `body:has(${TAB}):not(:has([data-root-content] + ${TAB})) { padding-bottom:`
      )
    );
  });

  test('T-TAB-3 홈 막대 여백이 있는 기기에서도 탭 높이가 본문에서 뺀 값(64 + safe-area)과 같다', () => {
    expect(css).toContain(
      squeeze(
        '--spacing-odok-tabbar-total: calc(var(--spacing-odok-tabbar-height) + env(safe-area-inset-bottom));'
      )
    );
    expect(
      readFileSync('src/features/app-shell/components/app-tab-bar.tsx', 'utf8')
    ).toContain('min-h-odok-tabbar-total');
  });
});
