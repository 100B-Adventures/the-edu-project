// 개념노트 실제 입력 시험(회장 12-17 "펜 누르고 화면 갖다대면 필기 안되고 확대 토글만 / 되돌리기 / 지우개").
// 펜은 CDP pointerType 'pen', 손가락은 touch 이벤트, 마우스는 page.mouse 로 보낸다. 판정은 캔버스 해시·픽셀·스크롤·확대 배율(내용 결과).
// 공용 입력 도구는 e2e/helpers/pointer-input.ts, 한 바퀴 시험은 e2e/helpers/ink-flow.ts. 풀이 화면 짝은 mvph-solve-input.spec.ts.
import { type Page, expect, test } from '@playwright/test';

import { inkRoundTrip } from './helpers/ink-flow';
import {
  attachPhoto,
  centerOf,
  dragMouse,
  mockPhotoServer,
  paperRect,
  photos,
  rectOf,
  reveal,
  selectedPhoto,
} from './helpers/photo-objects';
import {
  type Pt,
  assertFingerGestures,
  blockWrites,
  box,
  finger,
  inkHash,
  inkPixels,
  line,
  login,
  notCovered,
  pen,
  scrollToTop,
  shot,
  toolbarVisible,
  waitInkSettled,
} from './helpers/pointer-input';

const clearToasts = (page: Page) =>
  expect(page.locator('.Toastify__toast')).toHaveCount(0, { timeout: 20_000 });

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;

/** 쓸 수 있는 노트 상세로 들어간다. 스테이징 스모크 계정의 펜 노트(기본), MVPH_NOTE_URL 로 바꿀 수 있다. */
const NOTE_URL =
  process.env.MVPH_NOTE_URL ?? '/dashboard/student/unit-notes/17?pageId=9081';

/** 화면이 GA4 dataLayer 로 보낸 이벤트 이름. 서버 수집(PR-2)은 스위치가 꺼져 있어 요청이 0건이어야 한다. */
const sentEvents = (page: Page) =>
  page.evaluate(() =>
    (
      (window as unknown as { dataLayer?: Array<{ event?: string }> })
        .dataLayer ?? []
    )
      .map((e) => e.event)
      .filter((e): e is string => typeof e === 'string')
  );

const openFirstNote = async (page: Page) => {
  await page.goto(NOTE_URL, { waitUntil: 'domcontentloaded' });
  // 주소의 쪽이 더는 없으면 그 단원의 쪽 목록이 뜬다. 그 경우 목록의 첫 '필기' 쪽 링크로 들어간다.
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
  await expect(page.getByTestId('note-viewer')).toBeVisible();
  await expect(page.getByTestId('note-ink-layer')).toBeVisible();
  await page.waitForTimeout(1500);
};

/** 새 브라우저 상태(펜이 한 번도 안 닿은 기기)로 로그인한다. 측정 이벤트는 받아 적고 서버에는 보내지 않는다. */
const start = async (
  browser: import('@playwright/test').Browser,
  width: number,
  opts: { blockEvents?: boolean } = {}
) => {
  const height = width < 800 ? 844 : 768;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    isMobile: width < 800,
    baseURL: process.env.E2E_BASE_URL,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(600_000);
  page.setDefaultNavigationTimeout(600_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 160)));
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      /note-events|403/.test(m.text() + m.location().url)
    )
      consoleErrors.push(m.text().slice(0, 120));
  });
  const events: string[] = [];
  await page.route(/note-events/, (route) => {
    const body = route.request().postData() ?? '';
    const name = /"name":"([a-z_]+)"/.exec(body)?.[1];
    if (name) events.push(name);
    return opts.blockEvents ? route.abort() : route.fulfill({ status: 204 });
  });
  await blockWrites(page);
  await login(page, EMAIL ?? '', PASSWORD ?? '');
  page.setDefaultTimeout(150_000);
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp, pageErrors, events, consoleErrors };
};

for (const width of [390, 1024, 1440]) {
  test.describe(`노트 실입력 ${width}`, () => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');

    test(`${width}: 노트 상세 — 전체 화면 없이 펜·마우스 획, 지우개 부분 지우기, 되돌리기·다시 하기`, async ({
      browser,
    }) => {
      const { context, page, cdp, pageErrors, events, consoleErrors } =
        await start(browser, width);
      await openFirstNote(page);
      await toolbarVisible(page, width);
      const canvas = '[data-testid=note-ink-layer] canvas';
      await waitInkSettled(page, canvas);

      // 전체 화면: 처음엔 꺼져 있고, 종이를 눌러도(열 번 · 두 번) 켜지지 않는다. 확대 단추·창도 없다.
      const full = page.getByRole('button', { name: '전체 화면' });
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('note-zoom-button')).toHaveCount(0);
      const layer = await box(page, 'note-ink-layer');
      const origin: Pt = [layer.x + layer.width * 0.05, layer.y + 120];
      await shot(page, `view-${width}-before-pen`);
      const saveIds = [
        'edit-tool-pen',
        'edit-tool-eraser',
        'edit-tool-undo',
        'edit-tool-redo',
        'edit-photo-button',
        'note-save',
      ];
      await notCovered(page, saveIds);

      // 첫 획 전후로 종이 위쪽이 움직이지 않는다('저장 전' 줄이 생겨도 머리 줄이 안 늘어난다)
      const topBefore = (await box(page, 'note-ink-layer')).y;
      await pen(
        cdp,
        line([origin[0] + 10, origin[1] + 10], [origin[0] + 90, origin[1] + 40])
      );
      await expect(page.getByTestId('note-dirty-chip')).toBeVisible();
      expect(
        (await box(page, 'note-ink-layer')).y,
        '첫 획 뒤에도 종이 top 이 그대로다'
      ).toBe(topBefore);
      await notCovered(page, saveIds);
      await page.getByTestId('edit-tool-undo').click();

      await inkRoundTrip(page, cdp, {
        canvas,
        origin,
        paperWidth: layer.width * 0.9,
        label: `note.view ${width}`,
      });
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('note-photo-zoom')).toHaveCount(0);
      await shot(page, `view-${width}-after-roundtrip`);

      // 종이를 열 번 누르고 두 번 눌러도 전체 화면은 그대로(누름은 획이 될 뿐)
      for (let i = 0; i < 10; i++) {
        await page.mouse.click(layer.x + layer.width * 0.5, layer.y + 300);
      }
      await page.mouse.dblclick(layer.x + layer.width * 0.5, layer.y + 320);
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
        'data-full',
        'false'
      );

      // 단추로 켜면 켜지고(aria-pressed), 켠 동안·끈 뒤에도 획·되돌리기 기록이 그대로다
      const hashBefore = await inkHash(page, canvas);
      await full.click();
      await expect(full).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
        'data-full',
        'true'
      );
      await page.waitForTimeout(500);
      const fullLayer = await box(page, 'note-ink-layer');
      const fullFrom: Pt = [
        fullLayer.x + fullLayer.width * 0.3,
        fullLayer.y + 400,
      ];
      const px = await inkPixels(page, canvas);
      await pen(cdp, line(fullFrom, [fullFrom[0] + 120, fullFrom[1] + 30]));
      await expect
        .poll(() => inkPixels(page, canvas), {
          message: '전체 화면에서도 펜이 써진다',
        })
        .toBeGreaterThan(px);
      await expect(full).toHaveAttribute('aria-pressed', 'true');
      await shot(page, `view-${width}-full`);
      await page.getByTestId('edit-tool-undo').click();
      // 전체 화면은 캔버스 크기가 달라 해시를 직접 비교할 수 없다. 끈 뒤(같은 크기)에 켜기 전 모양인지 본다.
      await page.keyboard.press('Escape');
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      expect(await inkHash(page, canvas), 'Esc 로 꺼도 획이 같다').toBe(
        hashBefore
      );

      // 측정 이벤트: 첫 획 · 되돌리기/다시 하기 · 손가락 모드(직접 바꿈 아님이라 auto_pen 만)
      const sent = await sentEvents(page);
      expect(sent).toContain('note_first_stroke');
      expect(sent).toContain('note_undo');
      expect(events, '서버 수집 스위치가 꺼져 있어 요청이 없다').toEqual([]);
      expect(consoleErrors, '콘솔에 403 이 없다').toEqual([]);
      expect(pageErrors, `페이지 오류: ${pageErrors.join(' | ')}`).toEqual([]);
      await context.close();
    });

    test(`${width}: 노트 쓰기 — 바로 펜 획, 전체 화면 켜고 꺼도 획·기록 유지, 되돌리기·다시 하기·지우개`, async ({
      browser,
    }) => {
      const { context, page, cdp, pageErrors } = await start(browser, width);
      await openFirstNote(page);
      const nodeId = new URL(page.url()).pathname.match(
        /unit-notes\/(\d+)/
      )![1];
      await page.goto(`/dashboard/student/unit-notes/${nodeId}/write`, {
        waitUntil: 'domcontentloaded',
      });
      const canvas = '[data-testid=solution-drawing-surface] canvas';
      await expect(page.locator(canvas)).toBeVisible();
      await page.waitForTimeout(1500);
      await toolbarVisible(page, width);
      const full = page.getByRole('button', { name: '전체 화면' });
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      const pad = await box(page, 'solution-drawing-surface');
      expect(await inkPixels(page, canvas)).toBe(0);
      await shot(page, `write-${width}-before-pen`);

      await inkRoundTrip(page, cdp, {
        canvas,
        origin: [pad.x + pad.width * 0.05, pad.y + 60],
        paperWidth: pad.width * 0.9,
        label: `note.write ${width}`,
      });
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      await shot(page, `write-${width}-after-roundtrip`);

      // 전체 화면 켜기·끄기는 획·고른 도구·되돌리기 기록을 그대로 둔다
      const hashBefore = await inkHash(page, canvas);
      const undo = page.getByTestId('edit-tool-undo');
      await expect(undo).toBeEnabled();
      await full.click();
      await expect(full).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(600);
      expect(
        await inkPixels(page, canvas),
        '켠 직후에도 획이 그려져 있다(캔버스 크기는 달라진다)'
      ).toBeGreaterThan(50);
      await expect(undo, '켠 동안 되돌리기 기록이 있다').toBeEnabled();
      await shot(page, `write-${width}-full`);
      await page.keyboard.press('Escape');
      await expect(full).toHaveAttribute('aria-pressed', 'false');
      await page.waitForTimeout(600);
      expect(await inkHash(page, canvas), '끈 뒤 획이 같다').toBe(hashBefore);
      await expect(undo, '끈 뒤에도 되돌리기 기록이 있다').toBeEnabled();
      await undo.click();
      await expect.poll(() => inkHash(page, canvas)).not.toBe(hashBefore);

      expect(pageErrors, `페이지 오류: ${pageErrors.join(' | ')}`).toEqual([]);
      await context.close();
    });

    test(`${width}: 손가락 — 펜이 없던 기기는 손가락으로 쓰이고, 펜이 닿으면 자동으로 꺼지며, 그 뒤 손가락은 스크롤·확대`, async ({
      browser,
    }) => {
      const { context, page, cdp, pageErrors, events } = await start(
        browser,
        width
      );
      await openFirstNote(page);
      const canvas = '[data-testid=note-ink-layer] canvas';
      await waitInkSettled(page, canvas);
      const layer = await box(page, 'note-ink-layer');
      const from: Pt = [layer.x + layer.width * 0.2, layer.y + 140];
      const to: Pt = [layer.x + layer.width * 0.7, layer.y + 200];

      // 펜이 한 번도 안 닿은 기기: 손가락으로 쓰기가 켜져 있고 손가락 한 개가 획을 만든다
      await page.getByTestId('edit-tool-pen').click();
      const toggle = page.getByRole('switch', { name: '손가락으로 쓰기' });
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
      await page.getByTestId('edit-tool-pen').click();
      const base = await inkPixels(page, canvas);
      await finger(cdp, line(from, to));
      await expect
        .poll(() => inkPixels(page, canvas), {
          message: '손가락으로 쓰기 켜짐: 손가락 획',
        })
        .toBeGreaterThan(base + 50);
      const afterFinger = await inkPixels(page, canvas);

      // 펜이 처음 닿는다 → 자동으로 꺼지고 토스트가 한 번 뜬다
      await pen(cdp, line([from[0], from[1] + 40], [to[0], to[1] + 40]));
      await expect(
        page.getByText('펜이 닿았어요. 이제 손가락으로는 화면을 넘겨요').first()
      ).toBeVisible();
      await page.getByTestId('edit-tool-pen').click();
      await expect(toggle).toHaveAttribute('aria-checked', 'false');
      await page.getByTestId('edit-tool-pen').click();
      expect(await sentEvents(page)).toContain('note_finger_mode');
      expect(events, '서버 수집 스위치가 꺼져 있어 요청이 없다').toEqual([]);
      await shot(page, `view-${width}-finger-off`);

      // 꺼진 뒤: 손가락 한 개는 획이 아니라 스크롤, 두 손가락은 확대(선 불변)
      const drawn = await inkPixels(page, canvas);
      expect(drawn).toBeGreaterThan(afterFinger);
      await assertFingerGestures(page, cdp, canvas, from, drawn);
      await scrollToTop(page, canvas);

      // 새로 고침 뒤에도 꺼진 값이 남는다(기기 설정)
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('note-ink-layer')).toBeVisible();
      await page.getByTestId('edit-tool-pen').click();
      await expect(
        page.getByRole('switch', { name: '손가락으로 쓰기' })
      ).toHaveAttribute('aria-checked', 'false');

      expect(pageErrors, `페이지 오류: ${pageErrors.join(' | ')}`).toEqual([]);
      await context.close();
    });

    test(`${width}: 측정 주소가 막혀도 필기는 그대로 된다`, async ({
      browser,
    }) => {
      const { context, page, cdp } = await start(browser, width, {
        blockEvents: true,
      });
      await openFirstNote(page);
      const canvas = '[data-testid=note-ink-layer] canvas';
      await waitInkSettled(page, canvas);
      const layer = await box(page, 'note-ink-layer');
      const base = await inkPixels(page, canvas);
      await pen(
        cdp,
        line(
          [layer.x + layer.width * 0.2, layer.y + 140],
          [layer.x + layer.width * 0.7, layer.y + 200]
        )
      );
      await expect
        .poll(() => inkPixels(page, canvas))
        .toBeGreaterThan(base + 50);
      await context.close();
    });
  });
}

// ── PR-3 사진 개체(TC-320-03~09, 09b, R2) ─────────────────────────────────────────────
// 사진 올리기 서버 3곳과 판 저장·다시 읽기는 mock 이다(스테이징 데이터를 쓰지 않는다). 화면·입력·저장 본문은 실제다.
for (const width of [390, 1024, 1440]) {
  test.describe(`노트 사진 개체 ${width}`, () => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');

    test(`${width}: 붙이기·옮기기·크기·빼기·되돌리기·저장·다시 열기`, async ({
      browser,
    }) => {
      const { context, page, cdp, pageErrors } = await start(browser, width);
      const server = await mockPhotoServer(page);
      await openFirstNote(page);
      const canvas = '[data-testid=note-ink-layer] canvas';
      await waitInkSettled(page, canvas);
      const paper = await paperRect(page);

      // TC-320-03 붙이기: 폭 60%, 바로 골라짐(손잡이 4·빼기), 토스트, 10장 상한
      await attachPhoto(page, 1);
      await expect(page.getByText('사진을 붙였어요').first()).toBeVisible();
      const first = await rectOf(selectedPhoto(page));
      expect(first.width / paper.width).toBeGreaterThan(0.55);
      expect(first.width / paper.width).toBeLessThan(0.65);
      await expect(page.locator('[data-handle]')).toHaveCount(4);
      await expect(page.getByRole('menuitem', { name: '빼기' })).toBeVisible();
      await shot(page, `photo-${width}-selected-handles`);
      await attachPhoto(page, 2);
      const second = await rectOf(selectedPhoto(page));
      expect(second.y - first.y).toBeGreaterThan(10); // 같은 자리에 또 붙이면 아래로 비켜 붙는다

      // TC-320-04 옮기기(끌기)·키보드. 알림이 사진 위를 덮고 있으면 누름이 알림에 가므로 사라질 때까지 기다린다.
      await clearToasts(page);
      const before = await rectOf(selectedPhoto(page));
      const c = centerOf(before);
      await dragMouse(page, c, [c[0] - 30, c[1] + 20]);
      const dragged = await rectOf(selectedPhoto(page));
      expect(Math.abs(dragged.x - (before.x - 30))).toBeLessThan(3);
      await page.keyboard.press('ArrowRight');
      const nudged = await rectOf(selectedPhoto(page));
      expect(Math.abs(nudged.x - dragged.x - 8)).toBeLessThan(1.5);
      await page.keyboard.press('Shift+ArrowDown');
      const nudged2 = await rectOf(selectedPhoto(page));
      expect(Math.abs(nudged2.y - nudged.y - 40)).toBeLessThan(1.5);

      // TC-320-05 크기: 오른쪽 아래 손잡이를 끌면 반대쪽 모서리가 고정되고 비율이 유지된다. 80px 아래로는 못 줄어든다.
      await clearToasts(page);
      const handle = page.locator('[data-handle=nw]');
      const sizeBefore = await rectOf(selectedPhoto(page));
      const hb = await rectOf(handle);
      await dragMouse(page, centerOf(hb), [
        centerOf(hb)[0] + 40,
        centerOf(hb)[1] + 30,
      ]);
      const resized = await rectOf(selectedPhoto(page));
      // 반대쪽(오른쪽 아래) 모서리가 고정된다
      expect(
        Math.abs(resized.x + resized.width - (sizeBefore.x + sizeBefore.width))
      ).toBeLessThan(2);
      expect(
        Math.abs(
          resized.y + resized.height - (sizeBefore.y + sizeBefore.height)
        )
      ).toBeLessThan(2);
      expect(resized.width).toBeLessThan(sizeBefore.width - 10);
      expect(
        Math.abs(
          resized.height / resized.width - sizeBefore.height / sizeBefore.width
        )
      ).toBeLessThan(0.02);
      const hb2 = await rectOf(page.locator('[data-handle=nw]'));
      await dragMouse(
        page,
        centerOf(hb2),
        [centerOf(hb2)[0] + 2000, centerOf(hb2)[1] + 2000],
        6
      );
      const tiny = await rectOf(selectedPhoto(page));
      expect(tiny.width).toBeGreaterThanOrEqual(78);
      expect(tiny.width).toBeLessThan(90);

      // TC-320-06 입력 분담: 펜은 사진 위에서도 쓴다(사진을 고르지 않는다). 안 고른 사진을 마우스로 짧게 누르면 고른다.
      await page.keyboard.press('Escape');
      await clearToasts(page);
      await expect(selectedPhoto(page)).toHaveCount(0);
      const hashBefore = await inkHash(page, canvas);
      const target = await rectOf(photos(page).first());
      await pen(
        cdp,
        line(
          [target.x + 8, target.y + 8],
          [target.x + target.width - 8, target.y + 12]
        )
      );
      await expect.poll(() => inkHash(page, canvas)).not.toBe(hashBefore);
      await expect(selectedPhoto(page)).toHaveCount(0);
      await reveal(photos(page).nth(1));
      const t1 = await rectOf(photos(page).nth(1));
      await page.mouse.click(t1.x + 12, t1.y + 12);
      await expect(selectedPhoto(page)).toHaveCount(1);

      await clearToasts(page);
      // TC-320-07 빼기 → 토스트 되돌리기, 한 기록(Ctrl+Z)
      const count = await photos(page).count();
      // 빼기 전에 사진이 둘 이상이라, 한 장을 빼도 다른 사진이 남아 보이는 것이 정상이다(캡처의 남은 파란 사진).
      expect(count).toBeGreaterThanOrEqual(2);
      await page.keyboard.press('Delete');
      await expect(photos(page)).toHaveCount(count - 1);
      await expect(page.getByText('사진을 뺐어요').first()).toBeVisible();
      // Codex 1회차 1번: 알림이 떠 있는 단추(자료·이어진 개념)를 가려 누를 수 없게 하면 안 된다.
      const toastBox = await page
        .locator('.Toastify__toast')
        .first()
        .boundingBox();
      const floatBox = await page
        .getByTestId('note-float-buttons')
        .boundingBox();
      expect(toastBox).not.toBeNull();
      expect(floatBox).not.toBeNull();
      const overlap =
        toastBox!.x < floatBox!.x + floatBox!.width &&
        toastBox!.x + toastBox!.width > floatBox!.x &&
        toastBox!.y < floatBox!.y + floatBox!.height &&
        toastBox!.y + toastBox!.height > floatBox!.y;
      expect(overlap, '알림과 떠 있는 단추가 겹침').toBe(false);
      await shot(page, `photo-${width}-removed-toast`);
      await page.getByTestId('toast-undo').click();
      await expect(photos(page)).toHaveCount(count);
      await clearToasts(page);
      // 한 기록: 빼기 → Ctrl+Z 로 돌아오고 Ctrl+Shift+Z 로 다시 빠진다
      await reveal(photos(page).first());
      const t0 = await rectOf(photos(page).first());
      await page.mouse.click(t0.x + 12, t0.y + 12);
      await expect(selectedPhoto(page)).toHaveCount(1);
      await page.keyboard.press('Delete');
      await expect(photos(page)).toHaveCount(count - 1);
      await page.keyboard.press('Control+z');
      await expect(photos(page)).toHaveCount(count);
      await page.keyboard.press('Control+Shift+z');
      await expect(photos(page)).toHaveCount(count - 1);
      await page.keyboard.press('Control+z');
      await expect(photos(page)).toHaveCount(count);

      // 10장 상한: 열 장까지 붙고 열한 번째는 안내만 나오고 장수가 그대로다
      for (let n = count + 1; n <= 10; n += 1) await attachPhoto(page, n);
      await page.getByTestId('edit-photo-button').click();
      await page.getByTestId('photo-capture-album-input').setInputFiles({
        name: 'p.png',
        mimeType: 'image/png',
        buffer: Buffer.from('x'),
      });
      await expect(photos(page)).toHaveCount(10);
      await expect(page.getByText(/10장까지/).first()).toBeVisible();

      // TC-320-09b 자동 저장은 기기 초안뿐: 2초 넘게 기다려도 서버 저장은 0건, 저장 단추를 눌러야 1건
      await page.waitForTimeout(2600);
      expect(server.versionPosts()).toBe(0);
      await page.getByTestId('note-save').click();
      await expect.poll(() => server.versionPosts()).toBe(1);

      // TC-320-08 판 JSON v2 + 다시 열기: 사진 개체가 mediaId 로 실리고, 다시 열면 같은 자리에 돌아온다
      const saved = JSON.parse(server.versions[0] ?? '{}');
      expect(saved.v).toBe(2);
      expect(saved.photos).toHaveLength(10);
      expect(saved.photos[0].mediaId).toMatch(/^e2e-media-/);
      expect(saved.paper.w).toBeGreaterThan(100);
      const placed = await Promise.all(
        [0, 1, 9].map(async (i) => rectOf(photos(page).nth(i)))
      );
      server.setServedVersion(server.versions[0] ?? null);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('note-ink-layer')).toBeVisible();
      await expect(photos(page)).toHaveCount(10);
      const reopened = await Promise.all(
        [0, 1, 9].map(async (i) => rectOf(photos(page).nth(i)))
      );
      for (const [i, r] of reopened.entries()) {
        expect(Math.abs(r.width - (placed[i]?.width ?? 0))).toBeLessThan(3);
      }
      await expect(photos(page).first()).toHaveJSProperty('complete', true);

      // TC-320-R2 다시 연 노트를 고쳐 저장하면 사진 바이트를 보이는 주소에서 읽어 합성한다. 못 읽으면 저장하지 않고 알린다.
      server.failPhotoFetch(true);
      await page.keyboard.press('Control+a').catch(() => undefined);
      const hash2 = await inkHash(page, canvas);
      const r0 = await rectOf(page.getByTestId('note-ink-layer'));
      await pen(cdp, line([r0.x + 20, r0.y + 60], [r0.x + 90, r0.y + 80]));
      await expect.poll(() => inkHash(page, canvas)).not.toBe(hash2);
      const postsBefore = server.versionPosts();
      await page.getByTestId('note-save').click();
      await expect(
        page.getByText(/사진을 불러오지 못해 저장하지 못했어요/).first()
      ).toBeVisible();
      expect(server.versionPosts()).toBe(postsBefore);
      server.failPhotoFetch(false);
      await page.getByTestId('note-save').click();
      await expect.poll(() => server.versionPosts()).toBe(postsBefore + 1);

      expect(pageErrors).toEqual([]);
      await context.close();
    });
  });
}
