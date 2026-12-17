// 개념노트 실제 입력 시험(회장 12-17 "펜 누르고 화면 갖다대면 필기 안되고 확대 토글만 / 되돌리기 / 지우개").
// 펜은 CDP pointerType 'pen', 손가락은 touch 이벤트로 보낸다. 판정은 캔버스 픽셀·스크롤·확대 배율(내용 결과).
// 공용 입력 도구는 e2e/helpers/pointer-input.ts. 풀이 화면 짝은 mvph-solve-input.spec.ts.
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
  scrollToTop,
  shot,
  toolbarVisible,
  waitInkSettled,
} from './helpers/pointer-input';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;

const openFirstNote = async (page: Page) => {
  await page.goto('/dashboard/student/unit-notes', {
    waitUntil: 'domcontentloaded',
  });
  await page
    .getByTestId('notes-page')
    .getByRole('button', { name: /노트 열기$/ })
    .first()
    .click();
  await page
    .getByTestId('notes-below')
    .getByRole('link', { name: /쪽/ })
    .first()
    .click();
  await page.waitForURL(/unit-notes\/\d+/);
  await expect(page.getByTestId('note-viewer')).toBeVisible();
  await expect(page.getByTestId('note-ink-layer')).toBeVisible();
  await page.waitForTimeout(1500);
};

for (const width of [390, 1024, 1440]) {
  test.describe(`노트 실입력 ${width}`, () => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');

    test(`${width}: 펜·손가락·지우개·되돌리기·사진`, async ({ browser }) => {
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
      await blockWrites(page);
      await login(page, EMAIL ?? '', PASSWORD ?? '');
      page.setDefaultTimeout(150_000);
      const cdp = await context.newCDPSession(page);

      // ── 노트 상세(note.view) ──
      await openFirstNote(page);
      await toolbarVisible(page, width);
      const viewCanvas = '[data-testid=note-ink-layer] canvas';
      const layer = await box(page, 'note-ink-layer');
      const from: Pt = [layer.x + layer.width * 0.2, layer.y + 140];
      const to: Pt = [layer.x + layer.width * 0.7, layer.y + 200];
      // 저장된 필기가 이미 있는 노트일 수 있어 처음 픽셀 수를 기준으로 비교한다
      await waitInkSettled(page, viewCanvas);
      const base = await inkPixels(page, viewCanvas);
      const strokes0 = Number(
        await page.getByTestId('note-ink-layer').getAttribute('data-strokes')
      );

      // 펜 도구가 골라진 채 종이에 펜을 대면 확대·전체 화면이 아니라 필기다
      await expect(page.getByTestId('note-ink-layer')).toHaveAttribute(
        'data-writing',
        'true'
      );

      // 펜: 그어진다 → 되돌리면 처음 상태로
      await pen(cdp, line(from, to));
      await expect(page.getByTestId('note-ink-layer')).toHaveAttribute(
        'data-strokes',
        String(strokes0 + 1)
      );
      const penPixels = await inkPixels(page, viewCanvas);
      expect(penPixels).toBeGreaterThan(base + 50);
      await expect(page.getByTestId('note-photo-zoom')).toHaveCount(0);
      await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
        'data-full',
        'false'
      );
      await shot(page, `view-${width}-pen-drawn`);

      // 되돌리기 → 처음 픽셀로 원복 → 다시 그린다
      await page.getByTestId('edit-tool-undo').click();
      await expect.poll(() => inkPixels(page, viewCanvas)).toBe(base);
      await pen(cdp, line(from, to));
      await expect.poll(() => inkPixels(page, viewCanvas)).toBe(penPixels);

      // 손가락: 한 개 끌기는 스크롤, 두 손가락 벌리기는 확대. 어느 쪽도 선을 늘리지 않는다
      await assertFingerGestures(page, cdp, viewCanvas, from, penPixels);
      await scrollToTop(page, viewCanvas);

      await shot(page, `view-${width}-after-gestures`);
      // 지우개: 그은 선 위를 펜으로 쓸면 지워진다
      await page.getByTestId('edit-tool-eraser').click();
      await expect(page.getByTestId('note-ink-layer')).toHaveAttribute(
        'data-tool',
        'eraser'
      );
      await pen(cdp, line(from, to, 20));
      await expect
        .poll(() => inkPixels(page, viewCanvas))
        .toBeLessThan(penPixels);
      const erasedPixels = await inkPixels(page, viewCanvas);
      await shot(page, `view-${width}-erased`);
      // 지운 것도 되돌리기 대상
      await page.getByTestId('edit-tool-undo').click();
      await expect
        .poll(() => inkPixels(page, viewCanvas))
        .toBeGreaterThan(erasedPixels);

      // 크게 보기는 단추로만 있다
      await page.getByTestId('edit-tool-pen').click();
      await expect(page.getByTestId('note-zoom-button')).toBeVisible();

      // ── 노트 쓰기(note.write, 새 노트) ──
      const nodeId = new URL(page.url()).pathname.match(
        /unit-notes\/(\d+)/
      )![1];
      await page.goto(`/dashboard/student/unit-notes/${nodeId}/write`, {
        waitUntil: 'domcontentloaded',
      });
      const writeCanvas = '[data-testid=solution-drawing-surface] canvas';
      await expect(page.locator(writeCanvas)).toBeVisible();
      await page.waitForTimeout(1500);
      await toolbarVisible(page, width);
      const pad = await box(page, 'solution-drawing-surface');
      const wFrom: Pt = [pad.x + pad.width * 0.2, pad.y + 80];
      const wTo: Pt = [pad.x + pad.width * 0.7, pad.y + 140];
      expect(await inkPixels(page, writeCanvas)).toBe(0);
      await pen(cdp, line(wFrom, wTo));
      expect(await inkPixels(page, writeCanvas)).toBeGreaterThan(50);
      await shot(page, `write-${width}-pen-drawn`);
      await page.getByTestId('edit-tool-undo').click();
      await expect.poll(() => inkPixels(page, writeCanvas)).toBe(0);
      await pen(cdp, line(wFrom, wTo));
      await page.getByTestId('edit-tool-eraser').click();
      await pen(cdp, line(wFrom, wTo, 20));
      await expect.poll(() => inkPixels(page, writeCanvas)).toBe(0);
      await page.getByTestId('edit-tool-undo').click();
      await expect.poll(() => inkPixels(page, writeCanvas)).toBeGreaterThan(50);
      await page.getByTestId('edit-tool-pen').click();

      expect(pageErrors, `페이지 오류: ${pageErrors.join(' | ')}`).toEqual([]);
      await context.close();
    });
  });
}
