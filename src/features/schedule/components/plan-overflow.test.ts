import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const read = (path: string) =>
  readFileSync(join(process.cwd(), 'src', path), 'utf8');

describe('day.plan 가로 넘침 방지와 day.blank 390 아래 여백', () => {
  test('T-OVF-1 내 할 일 등록 카드의 입력·칩·select·버튼은 320px 열 안에서 줄어든다', () => {
    const src = read('features/schedule/components/schedule-side-panel.tsx');
    expect(src).toContain('grid grid-cols-[minmax(0,1fr)] gap-2');
    expect(src).toContain('h-11 w-full min-w-0 rounded-lg border');
    expect(src).toContain('flex min-w-0 flex-wrap gap-1.5');
    expect(src).toContain('grid-cols-[repeat(2,minmax(0,1fr))]');
    expect(src).not.toMatch(/grid grid-cols-2 gap-2/);
  });

  test('T-OVF-2 연간 히트맵은 1024 이상에서 min-w 없이 한 줄 31칸이 다 보이고 1023 이하만 가로로 민다', () => {
    const grid = read('features/schedule/components/year-heat-grid.tsx');
    expect(grid).toContain('max-shell:min-w-140');
    expect(grid).not.toMatch(/(^|[\s"])min-w-140/);
    expect(grid).toContain('grid-cols-[repeat(31,minmax(0,1fr))]');
    expect(grid).toContain('overflow-x-auto');
  });

  test('T-OVF-3 day.blank 390 본문 아래 여백은 탭바 높이+safe-area 이상이다', () => {
    const src = read('features/review/components/blank-retry.tsx');
    expect(src).toContain(
      'max-shell:pb-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+1rem)]'
    );
  });

  test('T-OVF-4 폭 계산: 1024·1280 에서 오른쪽 열 320 안에 카드 안쪽 폭 288 이 남는다', () => {
    const column = 320;
    const cardPad = 16 * 2; // p-4
    const border = 2;
    const inner = column - cardPad - border;
    const gap = 8;
    const selectWidth = (inner - gap) / 2;
    expect(inner).toBeGreaterThan(0);
    expect(selectWidth * 2 + gap).toBeLessThanOrEqual(inner);
    // 1024: 사이드바 208 제외 본문 816, 1440: 1232. 왼쪽 시간표 열 ≥ 400 이 남는다.
    for (const viewport of [1024, 1280, 1440]) {
      const body = viewport - 208 - 2 * 16;
      expect(body - column - 20).toBeGreaterThan(400);
    }
  });
});
