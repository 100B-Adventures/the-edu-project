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

const NOTE_URL =
  process.env.MVPH_NOTE_URL ?? '/dashboard/student/unit-notes/17?pageId=9081';

const SURFACE = '[data-testid=solution-drawing-surface] canvas';

type Rect = { x: number; y: number; width: number; height: number };
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** React #418(첫 그림 불일치)는 1440 에서 풀이·백지 화면 가리지 않고 간헐로 한 번씩 뜬다(이번 사진 흐름 밖). 숨기지 않고 주석으로 남기고 나머지 오류는 0 이어야 한다. */
const expectNoPageErrors = (errors: string[]) => {
  const hydration = errors.filter((e) => /React error #418/.test(e));
  if (hydration.length)
    test.info().annotations.push({
      type: '간헐 오류',
      description: `React #418 ×${hydration.length}`,
    });
  expect(errors.filter((e) => !/React error #418/.test(e))).toEqual([]);
};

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
  // 가로 넘침 0: 화면이 폭보다 넓으면(390 에서 394) 보이는 화면이 밀려 손·펜 좌표와 그려진 자리가 어긋난다(결함 ② 원인).
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    ),
    `${label}: 가로 넘침 0`
  ).toBeLessThanOrEqual(0);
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
  // 사진 위에서 필기 칸(canvas)이 맨 위인 가로 구간을 찾는다(고정된 카드·막대가 덮은 자리는 쓸 수 없는 자리다).
  const strip = await page.evaluate((r) => {
    for (let y = r.y + 12; y < r.y + r.height - 4; y += 16) {
      let first = -1;
      let last = -1;
      for (let x = r.x + 4; x < r.x + r.width - 4; x += 8) {
        const el = document.elementFromPoint(x, y);
        if (el?.tagName === 'CANVAS') {
          if (first < 0) first = x;
          last = x;
        }
      }
      if (first >= 0 && last - first > 40) return { y, x0: first, x1: last };
    }
    return null;
  }, target);
  expect(strip, `${label}: 사진 위에 필기 가능한 자리`).not.toBeNull();
  await pen(cdp, line([strip!.x0, strip!.y], [strip!.x1, strip!.y + 4]));
  await expect.poll(() => inkHash(page, SURFACE)).not.toBe(hash0);
  await expect(selectedPhoto(page)).toHaveCount(0);
  await expect(shell, `${label}: 펜 뒤에도 전체 화면이 아니다`).toHaveAttribute(
    'data-full',
    'false'
  );

  // 빼기 → 토스트 되돌리기 → 다시 빼기 → 막대 되돌리기(한 기록)
  const rect = await rectOf(photos(page).first());
  const hit = await page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x!, y!);
      return `${el?.tagName}|${el?.getAttribute('data-testid') ?? ''}|${(el?.closest('[data-testid=bottom-toast]')?.textContent ?? '').slice(0, 30)}|${Math.round(x!)},${Math.round(y!)}`;
    },
    [rect.x + 12, rect.y + 12]
  );
  await page.mouse.click(rect.x + 12, rect.y + 12);
  await expect(
    selectedPhoto(page),
    `${label}: 사진을 눌러 고른다 [맨 위: ${hit}]`
  ).toHaveCount(1);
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
          win.width * win.height * 0.6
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
      // 부드러운 스크롤이 끝나 자리가 멈출 때까지 기다린 뒤 잰다(움직이는 중에 재면 띠 좌표가 10px 어긋난다).
      let pad = await box(page, 'solution-drawing-surface');
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(150);
        const again = await box(page, 'solution-drawing-surface');
        const still = again.y === pad.y && again.x === pad.x;
        pad = again;
        if (still) break;
      }
      // 결함 ② 원인: 390 에서 화면이 4px 넓어 보이는 화면이 밀리면 펜 좌표와 그려진 자리가 어긋난다.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        ),
        `day.solnote ${width}: 가로 넘침 0`
      ).toBeLessThanOrEqual(0);
      // 결함 ②(390 지우개): 그을 자리 위를 다른 층(튜토리얼 카드·알림·창)이 덮으면 획도 지우개도 닿지 않는다.
      const covered = await page.evaluate(
        ([px, py, pw]) => {
          const out: string[] = [];
          for (const f of [0.05, 0.2, 0.45, 0.7]) {
            const x = px! + pw! * f;
            for (const dy of [80, 190]) {
              const el = document.elementFromPoint(x, py! + dy);
              if (el?.tagName !== 'CANVAS')
                out.push(
                  `${Math.round(x)},${Math.round(py! + dy)}:${el?.tagName}|${el?.getAttribute?.('data-testid') ?? ''}|${String(el?.className).slice(0, 40)}`
                );
            }
          }
          return out;
        },
        [pad.x, Math.max(pad.y, 0), pad.width]
      );
      expect(
        covered,
        `day.solnote ${width}: 그을 자리 위에 필기 칸이 맨 위다`
      ).toEqual([]);
      await inkRoundTrip(page, cdp, {
        canvas: SURFACE,
        origin: [pad.x + pad.width * 0.05, Math.max(pad.y, 0) + 80],
        paperWidth: pad.width * 0.9,
        label: `day.solnote ${width}`,
      });

      // 사진 한 바퀴 + 저장 본문
      await photoRound(page, cdp, width, `solnote-${width}`);
      expectNoPageErrors(pageErrors);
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
      expectNoPageErrors(pageErrors);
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
      expectNoPageErrors(pageErrors);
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
      expectNoPageErrors(pageErrors);
      await context.close();
    });
  });
}

for (const width of [390, 1024, 1440]) {
  test.describe(`노트 상세 사진 ${width}`, () => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
    test.setTimeout(420_000);

    test(`${width}: note.view — (a) 긴 순서 뒤에도 사진 유지 (b) 알림 ∩ 사진 = 0 (c) 머리 글자 누름에 풀림 (d) 손잡이를 단추가 안 가림`, async ({
      browser,
    }) => {
      const { context, page, cdp, pageErrors } = await start(browser, width);
      await page.goto(NOTE_URL, { waitUntil: 'domcontentloaded' });
      const viewer = page.getByTestId('note-viewer');
      if (
        !(await viewer.waitFor({ timeout: 30_000 }).then(
          () => true,
          () => false
        ))
      ) {
        await page
          .getByTestId('notes-below')
          .locator('a[href*="pageId="]')
          .first()
          .click();
        await page.waitForURL(/pageId=\d+/);
      }
      await expect(page.getByTestId('note-ink-layer')).toBeVisible();
      await page.waitForTimeout(1500);

      // (b) 붙인 직후 알림이 고른 사진을 덮지 않는다
      await attachPhoto(page, 1);
      await expect(selectedPhoto(page)).toHaveCount(1);
      await expect(page.getByText('사진을 붙였어요').first()).toBeVisible();
      const photoRect = await rectOf(selectedPhoto(page));
      const toastRect = await rectOf(page.getByTestId('bottom-toast'));
      expect(
        overlap(toastRect, photoRect),
        `note.view ${width}: 알림 ∩ 사진 = 0`
      ).toBe(0);
      await shot(page, `solve3-noteview-${width}-attached`);

      // (d) 사진을 오른쪽 끝으로 옮기면 오른쪽 아래 손잡이가 단추에 가려지지 않는다
      const c0 = centerOf(photoRect);
      await dragMouse(page, c0, [c0[0] + 3000, c0[1]]);
      const handle = await rectOf(page.locator('[data-handle=se]'));
      const topTag = await page.evaluate(([x, y]) => {
        const el = document.elementFromPoint(x!, y!);
        if (el?.closest('[data-handle]')) return 'handle';
        return `${el?.tagName}|${el?.getAttribute('data-testid') ?? ''}|${String(el?.className).slice(0, 80)}|${Math.round(x!)},${Math.round(y!)}|vw${innerWidth}`;
      }, centerOf(handle));
      expect(topTag, `note.view ${width}: se 손잡이가 맨 위`).toBe('handle');

      // (a) 이동·크기·획·빼기·토스트 되돌리기·키보드의 긴 순서 뒤에도 사진이 남는다
      const trail: string[] = [];
      const mark = async (name: string) => {
        trail.push(`${name}:${await photos(page).count()}`);
      };
      const sel = await rectOf(selectedPhoto(page));
      await dragMouse(page, centerOf(sel), [
        centerOf(sel)[0] - 60,
        centerOf(sel)[1] + 20,
      ]);
      await mark('이동');
      const hb = await rectOf(page.locator('[data-handle=nw]'));
      await dragMouse(page, centerOf(hb), [
        centerOf(hb)[0] + 30,
        centerOf(hb)[1] + 20,
      ]);
      await mark('크기');
      await page.keyboard.press('Escape');
      const now = await rectOf(photos(page).first());
      await pen(
        cdp,
        line([now.x + 20, now.y + 20], [now.x + now.width - 20, now.y + 24])
      );
      await mark('획');
      await page.mouse.click(now.x + 12, now.y + 12);
      await expect(selectedPhoto(page)).toHaveCount(1);
      await page.keyboard.press('Delete');
      await expect(photos(page)).toHaveCount(0);
      await page.getByTestId('toast-undo').click();
      await expect(photos(page)).toHaveCount(1);
      await mark('빼기·토스트 되돌리기');
      await page.waitForTimeout(3500);
      await page.mouse.click(now.x + 12, now.y + 12);
      await page.keyboard.press('ArrowLeft');
      await mark('←');
      await page.keyboard.press('Shift+ArrowDown');
      await mark('Shift+↓');
      await page.keyboard.press('Control+z');
      await mark('Ctrl+Z');
      await page.keyboard.press('Escape');
      await mark('Esc');
      expect(
        trail.at(-1),
        `note.view ${width}: 긴 순서 뒤 사진 수 [${trail.join(' → ')}]`
      ).toBe('Esc:1');

      // (c) 노트 머리 글자를 누르면 고르기가 풀린다
      await page.mouse.click(
        (await rectOf(photos(page).first())).x + 12,
        (await rectOf(photos(page).first())).y + 12
      );
      await expect(selectedPhoto(page)).toHaveCount(1);
      await page.getByRole('heading').first().click({ force: false });
      await expect(
        selectedPhoto(page),
        `note.view ${width}: 머리 글자 누름`
      ).toHaveCount(0);
      await shot(page, `solve3-noteview-${width}-final`);
      expectNoPageErrors(pageErrors);
      await context.close();
    });
  });
}
