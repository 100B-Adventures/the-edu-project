// 풀이 화면 실제 입력 시험. 풀이 화면의 필기판은 풀이노트·백지 다시 풀기와 같은 공용 SolutionDrawingPad 라서
// 여기서 펜 그리기·손가락 무그림·두 손가락 확대가 되면 같은 판을 쓰는 화면들의 입력 계약을 대표한다.
// 공용 입력 도구는 e2e/helpers/pointer-input.ts. 쓰기 요청(제출·업로드·자동 저장)은 모두 막는다.
import { type Page, expect, test } from '@playwright/test';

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

    test(`${width}: 펜 그리기 · 손가락 무그림 · 두 손가락 확대`, async ({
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
      await blockWrites(page);
      await login(page, EMAIL ?? '', PASSWORD ?? '');
      page.setDefaultTimeout(150_000);
      const cdp = await context.newCDPSession(page);

      expect(await openUnsolved(page), '풀이 화면에 도달').not.toBeNull();
      const surface = '[data-testid=solution-drawing-surface] canvas';
      // 풀이 칸은 시안 규칙(body:not(.full) .pad canvas{pointer-events:none})대로 전체 화면에서만 펜을 받는다.
      // 칸을 눌러 전체 화면으로 들어간 뒤의 입력 계약을 잰다(펜 한 번 대기 전환은 별도 결정 사항).
      await page
        .getByTestId('edit-shell-body')
        .click({ position: { x: 20, y: 20 } });
      await expect(
        page.getByRole('button', { name: '전체 화면 끄기' })
      ).toBeVisible();
      await page.locator(surface).first().scrollIntoViewIfNeeded();
      const pad = await box(page, 'solution-drawing-surface');
      // 위 머리줄(~70px)과 아래 도구 줄(~490px 아래)을 피해 보이는 가운데 띠에 긋는다
      const bandTop = Math.max(pad.y, 0) + 200;
      const from: Pt = [pad.x + pad.width * 0.2, bandTop];
      const to: Pt = [pad.x + pad.width * 0.7, bandTop + 60];

      await shot(page, `solve-${width}-before-pen`);
      const base = await inkPixels(page, surface);
      await pen(cdp, line(from, to));
      await expect
        .poll(() => inkPixels(page, surface), {
          message: '펜으로 그으면 선이 생긴다',
        })
        .toBeGreaterThan(base + 50);
      const drawn = await inkPixels(page, surface);
      await shot(page, `solve-${width}-pen-drawn`);

      await assertFingerGestures(page, cdp, surface, from, drawn);

      expect(pageErrors, `페이지 오류: ${pageErrors.join(' | ')}`).toEqual([]);
      await context.close();
    });
  });
}
