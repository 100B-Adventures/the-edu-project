// 개념노트 실제 입력 시험(회장 12-17 "펜 누르고 화면 갖다대면 필기 안되고 확대 토글만 / 사진 편집·삭제 / 되돌리기 / 지우개").
// 브라우저가 만드는 진짜 pointer 이벤트로 시험한다: CDP Input.dispatchMouseEvent(pointerType 'pen') 로 펜을, Input.dispatchTouchEvent 로 손가락을 보낸다.
// 손가락(touch)은 필기하지 않고 스크롤·확대에 쓴다. 사진 개체화는 이 시험 범위가 아니다(보류). 판정은 단추 상태가 아니라 캔버스 픽셀이라는 내용 결과다. 저장 단추는 누르지 않고 쓰기 요청은 막는다(스테이징 데이터 보존).
// 실행: E2E_BASE_URL=<로컬 서버> MVPH_*(스테이징 계정) 으로 playwright.note-input.config.ts 를 돌린다.
import { type CDPSession, type Page, expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;
const CAPTURE_DIR =
  process.env.FLOW_CAPTURE_DIR ||
  path.join(process.cwd(), 'test-results', 'note-input');

type Pt = [number, number];

const pen = async (cdp: CDPSession, pts: Pt[]) => {
  const base = { button: 'left', pointerType: 'pen', force: 0.5 } as const;
  await cdp.send('Input.dispatchMouseEvent', {
    ...base,
    type: 'mouseMoved',
    x: pts[0]![0],
    y: pts[0]![1],
    buttons: 0,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    ...base,
    type: 'mousePressed',
    x: pts[0]![0],
    y: pts[0]![1],
    buttons: 1,
    clickCount: 1,
  });
  for (const [x, y] of pts.slice(1))
    await cdp.send('Input.dispatchMouseEvent', {
      ...base,
      type: 'mouseMoved',
      x,
      y,
      buttons: 1,
    });
  const last = pts[pts.length - 1]!;
  await cdp.send('Input.dispatchMouseEvent', {
    ...base,
    type: 'mouseReleased',
    x: last[0],
    y: last[1],
    buttons: 0,
    clickCount: 1,
  });
};

/** 손가락 하나(또는 둘)가 닿아 끌고 뗀다. 둘이면 같은 간격으로 함께 움직인다. */
const finger = async (cdp: CDPSession, pts: Pt[], second?: Pt[]) => {
  const at = (i: number) => [
    { x: pts[i]![0], y: pts[i]![1], id: 1 },
    ...(second ? [{ x: second[i]![0], y: second[i]![1], id: 2 }] : []),
  ];
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: at(0),
  });
  for (let i = 1; i < pts.length; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: at(i),
    });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
};

const line = (from: Pt, to: Pt, steps = 14): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => [
    from[0] + ((to[0] - from[0]) * i) / steps,
    from[1] + ((to[1] - from[1]) * i) / steps,
  ]);

/** 필기 층 캔버스에 그려진(투명하지 않은) 픽셀 수. 그리기·되돌리기·지우기의 내용 결과다. */
const inkPixels = (page: Page, canvasSelector: string) =>
  page.evaluate((selector) => {
    const canvas = document.querySelector(selector) as HTMLCanvasElement | null;
    if (!canvas) return -1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return -1;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) count++;
    return count;
  }, canvasSelector);

/** 캔버스를 품은 스크롤 영역(없으면 창)의 스크롤 위치와 스크롤할 수 있는지. 손가락 끌기가 움직일 대상을 그대로 잰다. */
const scrollState = (page: Page, canvasSelector: string) =>
  page.evaluate((selector) => {
    let node = document.querySelector(selector)?.parentElement ?? null;
    while (node) {
      const overflowY = getComputedStyle(node).overflowY;
      if (
        (overflowY === 'auto' || overflowY === 'scroll') &&
        node.scrollHeight > node.clientHeight
      )
        return { top: node.scrollTop, can: true };
      node = node.parentElement;
    }
    return {
      top: window.scrollY,
      can: document.scrollingElement!.scrollHeight > window.innerHeight + 2,
    };
  }, canvasSelector);

const box = async (page: Page, testId: string) => {
  const b = await page.getByTestId(testId).boundingBox();
  expect(b, `${testId} 가 화면에 없다`).not.toBeNull();
  return b!;
};

const shot = async (page: Page, name: string) => {
  fs.mkdirSync(CAPTURE_DIR, { recursive: true });
  await page.screenshot({ path: path.join(CAPTURE_DIR, `${name}.png`) });
};

const login = async (page: Page) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 600_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

/** 스테이징 데이터를 건드리는 쓰기 요청은 막는다(시험이 저장하지 않지만 자동 저장·사진 붙이기도 서버로 못 가게). */
const blockWrites = async (page: Page) => {
  await page.route(/\/(unit-notes|common\/media)\b/, (route) => {
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD') return route.continue();
    return route.abort();
  });
};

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

const toolbarVisible = async (page: Page, width: number) => {
  for (const id of [
    'edit-tool-pen',
    'edit-tool-eraser',
    'edit-tool-undo',
    'edit-photo-button',
  ]) {
    const b = await box(page, id);
    expect(b.width, `${id} 너비`).toBeGreaterThan(0);
    expect(b.x, `${id} 왼쪽이 화면 안`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, `${id} 오른쪽이 화면 안`).toBeLessThanOrEqual(width);
    await expect(page.getByTestId(id)).toBeVisible();
  }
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
      await login(page);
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

      // 손가락 한 개로 끌어도, 두 손가락이 닿아도 선이 늘지 않는다(스크롤·확대에 쓴다)
      const scrollBefore = await scrollState(page, viewCanvas);
      await finger(
        cdp,
        line([from[0], from[1] + 120], [from[0], from[1] - 20])
      );
      expect(await inkPixels(page, viewCanvas)).toBe(penPixels);
      // 스크롤할 수 있는 화면이면 손가락 끌기로 실제로 움직인다
      if (scrollBefore.can)
        expect((await scrollState(page, viewCanvas)).top).toBeGreaterThan(
          scrollBefore.top
        );
      await finger(
        cdp,
        line([from[0], from[1] + 90], [to[0], to[1] + 90]),
        line([from[0] + 40, from[1] + 90], [to[0] + 40, to[1] + 90])
      );
      expect(await inkPixels(page, viewCanvas)).toBe(penPixels);
      await page.evaluate(() => window.scrollTo(0, 0));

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
