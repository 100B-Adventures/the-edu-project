// 풀이 화면 실제 입력 시험. 풀이 화면의 필기판은 풀이노트·백지 다시 풀기와 같은 공용 SolutionDrawingPad 라서
// 여기서 펜 그리기·지우기·되돌리기·다시 하기·손가락 무그림·두 손가락 확대가 되면 같은 판을 쓰는 화면들의 입력 계약을 대표한다.
// 3.2.0(D-170): 풀이 셸 첫 누름은 전체 화면이 아니다. 전체 화면에 들어가지 않고 첫 누름부터 펜 획이 써진다.
// 공용 입력 도구는 e2e/helpers/pointer-input.ts. 쓰기 요청(제출·업로드·자동 저장)은 모두 막는다.
import { type Page, expect, test } from '@playwright/test';

import { inkRoundTrip } from './helpers/ink-flow';
import {
  type Pt,
  assertFingerGestures,
  blockWrites,
  box,
  inkPixels,
  line,
  login,
  pen,
  shot,
} from './helpers/pointer-input';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;

/** 아직 안 푼 객관식 문제를 찾아 풀이 화면에 도달한다(읽기 요청만 쓴다). */
const openUnsolved = async (page: Page) => {
  const candidates = await page.evaluate(async () => {
    const list = await (
      await fetch('/api/v1/public/challenges?size=40')
    ).text();
    const ids = Array.from(
      list.matchAll(/"(?:challengeId|id)"\s*:\s*(\d+)/g)
    ).map((m) => m[1] as string);
    const open: string[] = [];
    for (const id of Array.from(new Set(ids))) {
      const notes = await (
        await fetch(`/api/v1/student/solution-notes?challengeId=${id}`)
      ).text();
      if (/"items"\s*:\s*\[\s*\]/.test(notes)) open.push(id);
    }
    return open;
  });
  test.skip(candidates.length === 0, '아직 안 푼 문제가 없다');
  for (const id of candidates) {
    await page.goto(`/open-challenge/${id}`, { waitUntil: 'networkidle' });
    if (
      await page
        .getByTestId('solve-edit-page')
        .isVisible()
        .catch(() => false)
    )
      return id;
  }
  return null;
};

for (const width of [390, 1024, 1440]) {
  test.describe(`풀이 화면 실입력 ${width}`, () => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');

    test(`${width}: 전체 화면 진입 없이 펜 획 · 한 바퀴(지우개·되돌리기·다시 하기) · 손가락 무그림 · 두 손가락 확대`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width, height: width < 800 ? 844 : 768 },
        hasTouch: true,
        isMobile: width < 800,
        baseURL: process.env.E2E_BASE_URL,
      });
      const page = await context.newPage();
      page.setDefaultTimeout(600_000);
      page.setDefaultNavigationTimeout(600_000);
      const pageErrors: string[] = [];
      page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 160)));
      await page.route(/note-events/, (route) =>
        route.fulfill({ status: 204 })
      );
      await blockWrites(page);
      await login(page, EMAIL ?? '', PASSWORD ?? '');
      page.setDefaultTimeout(150_000);
      const cdp = await context.newCDPSession(page);

      expect(await openUnsolved(page), '풀이 화면에 도달').not.toBeNull();
      const surface = '[data-testid=solution-drawing-surface] canvas';
      const shell = page.getByTestId('edit-shell-root');
      await expect(shell).toHaveAttribute('data-full', 'false');

      // 풀이 칸을 눌러도 전체 화면이 되지 않는다(A078): 가장자리 빈 곳을 열 번 누른다
      await page
        .getByTestId('edit-shell-body')
        .click({ position: { x: 20, y: 20 }, clickCount: 2 });
      await expect(shell).toHaveAttribute('data-full', 'false');
      await expect(page.getByTestId('edit-shell-enter-hint')).toHaveCount(0);
      await page.locator(surface).first().scrollIntoViewIfNeeded();
      const pad = await box(page, 'solution-drawing-surface');
      const bandTop = Math.max(pad.y, 0) + 200;
      const from: Pt = [pad.x + pad.width * 0.2, bandTop];
      const to: Pt = [pad.x + pad.width * 0.7, bandTop + 60];

      await shot(page, `solve-${width}-before-pen`);
      const base = await inkPixels(page, surface);
      await pen(cdp, line(from, to));
      await expect
        .poll(() => inkPixels(page, surface), {
          message: '전체 화면 진입 없이 첫 누름부터 펜으로 그으면 선이 생긴다',
        })
        .toBeGreaterThan(base + 50);
      await expect(shell, '펜 획 뒤에도 전체 화면이 아니다').toHaveAttribute(
        'data-full',
        'false'
      );
      const drawn = await inkPixels(page, surface);
      await shot(page, `solve-${width}-pen-drawn`);

      await assertFingerGestures(page, cdp, surface, from, drawn);
      await expect(shell).toHaveAttribute('data-full', 'false');

      // 같은 판의 한 바퀴: 마우스·지우개 부분 지우기·되돌리기·다시 하기
      await page.locator(surface).first().scrollIntoViewIfNeeded();
      const pad2 = await box(page, 'solution-drawing-surface');
      await page.getByTestId('edit-tool-undo').click();
      await expect.poll(() => inkPixels(page, surface)).toBe(base);
      await inkRoundTrip(page, cdp, {
        canvas: surface,
        origin: [pad2.x + pad2.width * 0.05, Math.max(pad2.y, 0) + 80],
        paperWidth: pad2.width * 0.9,
        label: `day.solve ${width}`,
      });
      await expect(shell).toHaveAttribute('data-full', 'false');

      // 전체 화면은 머리 단추로만(1024 이상에서 보임)
      if (width >= 1024) {
        const fullButton = page.getByTestId('solve-fullscreen');
        await fullButton.click();
        await expect(shell).toHaveAttribute('data-full', 'true');
        await page.keyboard.press('Escape');
        await expect(shell).toHaveAttribute('data-full', 'false');
      }

      expect(pageErrors, `페이지 오류: ${pageErrors.join(' | ')}`).toEqual([]);
      await context.close();
    });
  });
}
