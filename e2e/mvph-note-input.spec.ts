// 개념노트 실제 입력 시험(회장 12-17 "펜 누르고 화면 갖다대면 필기 안되고 확대 토글만 / 되돌리기 / 지우개").
// 펜은 CDP pointerType 'pen', 손가락은 touch 이벤트, 마우스는 page.mouse 로 보낸다. 판정은 캔버스 해시·픽셀·스크롤·확대 배율(내용 결과).
// 공용 입력 도구는 e2e/helpers/pointer-input.ts, 한 바퀴 시험은 e2e/helpers/ink-flow.ts. 풀이 화면 짝은 mvph-solve-input.spec.ts.
import { type Page, expect, test } from '@playwright/test';

import { inkRoundTrip } from './helpers/ink-flow';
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
