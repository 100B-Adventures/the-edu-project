// PR-4 풀이 3화면(day.solve · day.solnote · day.blank) 사진 개체 + 12-18 스테이징 결함 6건 (TC-320-14, 77l, A315~A317).
// 풀이 셸 세 화면은 같은 부품(SolutionDrawingPad·사진 개체)이라 화면마다 같은 한 바퀴(붙이기 → 골라짐 → 옮기기 → 크기 → 빼기·되돌리기 → 펜 획)를 돈다.
// 사진 올리기 서버 3곳과 저장 본문 받기는 mock 이다(스테이징 데이터를 쓰지 않는다). 화면·입력·저장 본문은 실제다.
// 대상 id 는 환경변수: MVPH_SOLNOTE_ID(day.solnote, 기본 9136) · MVPH_SOLVE_CHALLENGE_ID(day.solve) · MVPH_BLANK_WA_ID(day.blank).
import { type Page, expect, test } from '@playwright/test';
import { gunzipSync } from 'node:zlib';

import { inkRoundTrip } from './helpers/ink-flow';
import {
  attachPhoto,
  centerOf,
  dragMouse,
  mockPhotoServer,
  photos,
  rectOf,
  selectedPhoto,
} from './helpers/photo-objects';
import {
  blockWrites,
  box,
  inkHash,
  line,
  login,
  pen,
  shot,
} from './helpers/pointer-input';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;
const SOLNOTE_ID = process.env.MVPH_SOLNOTE_ID ?? '9136';
const SOLVE_ID = process.env.MVPH_SOLVE_CHALLENGE_ID;
const BLANK_ID = process.env.MVPH_BLANK_WA_ID;

const SURFACE = '[data-testid=solution-drawing-surface] canvas';

type Rect = { x: number; y: number; width: number; height: number };
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

const toastCount = (page: Page) => page.locator('.Toastify__toast').count();

const start = async (
  browser: import('@playwright/test').Browser,
  width: number
) => {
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
  // 해설 열람(POST …/explanation)은 서버에 기록이 남는 요청이라 몇 번 나가는지 센다(막기 전에 센다).
  const explanationPosts: string[] = [];
  page.on('request', (r) => {
    if (
      r.method() === 'POST' &&
      /\/solution-notes\/\d+\/explanation/.test(r.url())
    )
      explanationPosts.push(r.url());
  });
  await page.route(/note-events/, (route) => route.fulfill({ status: 204 }));
  await blockWrites(page);
  await login(page, EMAIL ?? '', PASSWORD ?? '');
  page.setDefaultTimeout(150_000);
  const cdp = await context.newCDPSession(page);
  const server = await mockPhotoServer(page);
  return { context, page, cdp, pageErrors, explanationPosts, server };
};

/** 시안 사진 한 바퀴(AC-85h~85m, A317)를 이 화면의 종이 위에서 돈다. */
const photoRound = async (
  page: Page,
  cdp: import('@playwright/test').CDPSession,
  width: number,
  label: string
) => {
  await page.locator(SURFACE).first().scrollIntoViewIfNeeded();
  const paper = await box(page, 'solution-drawing-surface');
  const shell = page.getByTestId('edit-shell-root');

  // 붙이기: 종이 폭의 60%, 바로 골라짐(손잡이 4·빼기), 알림은 하나
  await attachPhoto(page, 1);
  await expect(selectedPhoto(page)).toHaveCount(1);
  await expect(page.locator('[data-handle]')).toHaveCount(4);
  await expect(page.getByRole('menuitem', { name: '빼기' })).toBeVisible();
  const first = await rectOf(selectedPhoto(page));
  expect(first.width / paper.width, `${label}: 폭 60%`).toBeGreaterThan(0.55);
  expect(first.width / paper.width, `${label}: 폭 60%`).toBeLessThan(0.65);
  await expect(page.getByText('사진을 붙였어요').first()).toBeVisible();
  // 결함 ⑤: 알림은 한 번에 하나(스테이징 1024 에서 세 개가 쌓였다)
  expect(await toastCount(page), `${label}: 알림이 하나`).toBe(1);
  // 결함 ⑥: 알림이 고른 사진·손잡이와 겹치지 않는다(390 에서 사진 아래쪽을 가렸다)
  const toastRect = await rectOf(page.getByTestId('bottom-toast'));
  const photoRect = await rectOf(selectedPhoto(page));
  expect(overlap(toastRect, photoRect), `${label}: 알림 ∩ 사진 = 0`).toBe(0);
  for (const handle of ['nw', 'ne', 'sw', 'se']) {
    const h = await rectOf(page.locator(`[data-handle=${handle}]`));
    expect(overlap(toastRect, h), `${label}: 알림 ∩ 손잡이 ${handle} = 0`).toBe(
      0
    );
  }
  await shot(page, `solve3-${label}-selected`);
  // 결함 ⑤: '사진을 붙였어요' 가 저절로 닫힌다
  await expect
    .poll(() => toastCount(page), {
      message: `${label}: 알림이 저절로 닫힌다`,
      timeout: 9000,
    })
    .toBe(0);

  // 옮기기(끌기·화살표)
  const before = await rectOf(selectedPhoto(page));
  const c = centerOf(before);
  await dragMouse(page, c, [c[0] + 30, c[1] + 20]);
  const dragged = await rectOf(selectedPhoto(page));
  expect(Math.abs(dragged.x - (before.x + 30))).toBeLessThan(3);
  await page.keyboard.press('ArrowRight');
  const nudged = await rectOf(selectedPhoto(page));
  expect(Math.abs(nudged.x - dragged.x - 8)).toBeLessThan(1.5);

  // 크기(손잡이): 반대쪽 모서리가 고정되고 비율이 유지된다
  const sizeBefore = await rectOf(selectedPhoto(page));
  const hb = await rectOf(page.locator('[data-handle=nw]'));
  await dragMouse(page, centerOf(hb), [
    centerOf(hb)[0] + 40,
    centerOf(hb)[1] + 30,
  ]);
  const resized = await rectOf(selectedPhoto(page));
  expect(resized.width).toBeLessThan(sizeBefore.width - 10);
  expect(
    Math.abs(resized.x + resized.width - (sizeBefore.x + sizeBefore.width))
  ).toBeLessThan(2);

  // 펜은 사진 위에서도 쓴다(사진을 고르지 않는다). 전체 화면은 켜지지 않는다.
  await page.keyboard.press('Escape');
  await expect(selectedPhoto(page)).toHaveCount(0);
  const hash0 = await inkHash(page, SURFACE);
  const target = await rectOf(photos(page).first());
  await pen(
    cdp,
    line(
      [target.x + 8, target.y + 8],
      [target.x + target.width - 8, target.y + 12]
    )
  );
  await expect.poll(() => inkHash(page, SURFACE)).not.toBe(hash0);
  await expect(selectedPhoto(page)).toHaveCount(0);
  await expect(shell, `${label}: 펜 뒤에도 전체 화면이 아니다`).toHaveAttribute(
    'data-full',
    'false'
  );

  // 빼기 → 토스트 되돌리기 → 다시 빼기 → 막대 되돌리기(한 기록)
  const rect = await rectOf(photos(page).first());
  await page.mouse.click(rect.x + 12, rect.y + 12);
  await expect(selectedPhoto(page)).toHaveCount(1);
  await page.keyboard.press('Delete');
  await expect(photos(page)).toHaveCount(0);
  await expect(page.getByText('사진을 뺐어요').first()).toBeVisible();
  expect(await toastCount(page), `${label}: 빼기 알림도 하나`).toBe(1);
  await page.getByTestId('toast-undo').click();
  await expect(photos(page)).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect(photos(page)).toHaveCount(1); // 막대 되돌리기 한 번 = 사진 옮김·크기 중 마지막이나 획 하나가 취소된다(사진은 남는다)
  await shot(page, `solve3-${label}-after-undo`);
};

for (const width of [390, 1024, 1440]) {
  test.describe(`풀이 3화면 사진 ${width}`, () => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
    test.setTimeout(420_000);

    test(`${width}: day.solnote — 결함 ①②③④ + 사진 한 바퀴 + 저장 본문(v2 photos, mediaIds)`, async ({
      browser,
    }) => {
      const { context, page, cdp, pageErrors, explanationPosts, server } =
        await start(browser, width);
      // 저장 본문 받기: 판 JSON(gz) PUT 과 고쳐 저장(revisions) POST 본문을 적어 두고 서버에는 실패로 돌려준다
      const puts: Buffer[] = [];
      await page.route(/__e2e_put\//, async (route) => {
        const body = route.request().postDataBuffer();
        if (body) puts.push(body);
        await route.fallback();
      });
      let reviseBody: Record<string, unknown> | null = null;
      await page.route(/\/solution-notes\/\d+\/revisions/, async (route) => {
        reviseBody = JSON.parse(route.request().postData() ?? '{}');
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ status: 400, message: 'e2e', code: 'E2E' }),
        });
      });

      await page.goto(`/dashboard/student/solution-notes/${SOLNOTE_ID}`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByTestId('solution-drawing-surface')).toBeVisible();
      await expect(page.getByTestId('note-save-fix')).toBeVisible();
      await page.waitForTimeout(2500);

      // ④ 진입 때 해설 열람 요청은 한 번
      expect(explanationPosts, '해설 열람 POST 횟수').toHaveLength(1);

      // ③ 1024 이상: 해설 창은 문제 칸 위에 뜨고 풀이 칸(종이)을 덮지 않는다
      const surface = await box(page, 'solution-drawing-surface');
      if (width >= 1024) {
        const win = await rectOf(page.getByTestId('floating-explanation'));
        expect(overlap(win, surface), '해설 창 ∩ 풀이 칸 = 0').toBe(0);
        const problem = await rectOf(page.getByTestId('solve-problem'));
        expect(overlap(win, problem), '해설 창은 문제 칸 위').toBeGreaterThan(
          problem.width * problem.height * 0.5
        );
      }
      await shot(page, `solve3-solnote-${width}-enter`);

      // ① 튜토리얼 카드가 고친 풀이 저장 단추를 가리지 않는다
      const card = page.getByTestId('tutorial-guide');
      if (await card.isVisible().catch(() => false)) {
        const save = await rectOf(page.getByTestId('note-save-fix'));
        const cardRect = await rectOf(card);
        expect(overlap(cardRect, save), '튜토리얼 카드 ∩ 저장 단추 = 0').toBe(
          0
        );
      }

      // ② 지우개 부분 지우기(390 에서 줄지 않았다) + 되돌리기·다시 하기 한 바퀴
      await page.locator(SURFACE).first().scrollIntoViewIfNeeded();
      const pad = await box(page, 'solution-drawing-surface');
      await inkRoundTrip(page, cdp, {
        canvas: SURFACE,
        origin: [pad.x + pad.width * 0.05, Math.max(pad.y, 0) + 80],
        paperWidth: pad.width * 0.9,
        label: `day.solnote ${width}`,
      });

      // 사진 한 바퀴 + 저장 본문
      await photoRound(page, cdp, width, `solnote-${width}`);
      await expect(page.getByTestId('note-save-fix')).toBeEnabled();
      await page.getByTestId('note-save-fix').click();
      await expect.poll(() => reviseBody).not.toBeNull();
      const body = reviseBody as unknown as {
        mediaIds?: string[];
        handwriting?: { schemaVersion?: number };
      };
      expect(body.mediaIds?.[0]).toMatch(/^e2e-media-/);
      expect(body.handwriting?.schemaVersion).toBe(2);
      const gz = puts
        .map((buf) => {
          try {
            return JSON.parse(gunzipSync(buf).toString('utf8')) as {
              photos?: Array<{ mediaId: string; w: number; z: number }>;
            };
          } catch {
            return null;
          }
        })
        .find((json) => json?.photos);
      expect(gz?.photos?.[0]?.mediaId).toMatch(/^e2e-media-/);
      expect(server.photoPuts()).toBeGreaterThan(0);
      expect(pageErrors).toEqual([]);
      await context.close();
    });

    test(`${width}: day.solve — 종이 풀이 사진이 풀이 칸 위 개체로 붙고 전체 화면 없이 한 바퀴`, async ({
      browser,
    }) => {
      test.skip(!SOLVE_ID, 'MVPH_SOLVE_CHALLENGE_ID 필요');
      const { context, page, cdp, pageErrors } = await start(browser, width);
      await page.goto(`/open-challenge/${SOLVE_ID}`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByTestId('solve-edit-page')).toBeVisible();
      await expect(page.getByTestId('edit-shell-root')).toHaveAttribute(
        'data-full',
        'false'
      );
      await photoRound(page, cdp, width, `solve-${width}`);
      expect(pageErrors).toEqual([]);
      await context.close();
    });

    test(`${width}: day.blank — 백지에 붙인 사진이 같은 개체로 한 바퀴`, async ({
      browser,
    }) => {
      test.skip(!BLANK_ID, 'MVPH_BLANK_WA_ID 필요');
      const { context, page, cdp, pageErrors } = await start(browser, width);
      await page.goto(`/dashboard/student/review/blank/${BLANK_ID}`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.getByTestId('solution-drawing-surface')).toBeVisible();
      await photoRound(page, cdp, width, `blank-${width}`);
      expect(pageErrors).toEqual([]);
      await context.close();
    });
  });
}
