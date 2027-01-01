// 실제 입력 시험 공용 헬퍼: 브라우저가 만드는 진짜 pointer 이벤트(CDP)로 펜·손가락·두 손가락 벌리기를 보내고,
// 캔버스 픽셀·스크롤 위치·확대 배율 같은 내용 결과를 읽는다. 노트 상세·쓰기·풀이 화면 시험이 함께 쓴다.
import { type CDPSession, type Page, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export type Pt = [number, number];

export const CAPTURE_DIR =
  process.env.FLOW_CAPTURE_DIR ||
  path.join(process.cwd(), 'test-results', 'note-input');

/** 펜(pointerType 'pen')으로 점들을 따라 누르고 끌고 뗀다. */
export const pen = async (cdp: CDPSession, pts: Pt[]) => {
  const base = { button: 'left', pointerType: 'pen', force: 0.5 } as const;
  const [x0, y0] = pts[0]!;
  await cdp.send('Input.dispatchMouseEvent', {
    ...base,
    type: 'mouseMoved',
    x: x0,
    y: y0,
    buttons: 0,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    ...base,
    type: 'mousePressed',
    x: x0,
    y: y0,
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
  const [x1, y1] = pts[pts.length - 1]!;
  await cdp.send('Input.dispatchMouseEvent', {
    ...base,
    type: 'mouseReleased',
    x: x1,
    y: y1,
    buttons: 0,
    clickCount: 1,
  });
};

/** 손가락 하나(또는 둘)가 닿아 각자의 길을 따라 끌고 뗀다. */
export const finger = async (cdp: CDPSession, pts: Pt[], second?: Pt[]) => {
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

export const line = (from: Pt, to: Pt, steps = 14): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => [
    from[0] + ((to[0] - from[0]) * i) / steps,
    from[1] + ((to[1] - from[1]) * i) / steps,
  ]);

/**
 * 두 손가락 벌리기(pinch). 가운데를 지키며 두 접점 사이 거리를 start → end 로 늘린다.
 * 두 접점이 같은 방향으로 함께 움직이는 이동과 달리 접점 사이 거리 자체가 바뀐다.
 */
export const pinchOut = async (
  cdp: CDPSession,
  center: Pt,
  startGap = 60,
  endGap = 260
) => {
  const steps = 12;
  const gaps = Array.from(
    { length: steps + 1 },
    (_, i) => startGap + ((endGap - startGap) * i) / steps
  );
  const left: Pt[] = gaps.map((g) => [center[0] - g / 2, center[1]]);
  const right: Pt[] = gaps.map((g) => [center[0] + g / 2, center[1]]);
  await finger(cdp, left, right);
  return { startGap, endGap };
};

/** 필기 층 캔버스에 그려진(투명하지 않은) 픽셀 수. 그리기·되돌리기·지우기의 내용 결과다. */
export const inkPixels = (page: Page, canvasSelector: string) =>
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

/** 캔버스 전체 픽셀의 해시(FNV-1a). 그리기·되돌리기·다시 하기·지우기의 내용 결과를 같은 값끼리 비교한다. */
export const inkHash = (page: Page, canvasSelector: string) =>
  page.evaluate((selector) => {
    const canvas = document.querySelector(selector) as HTMLCanvasElement | null;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return 'none';
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      hash ^= i;
      hash = Math.imul(hash, 16777619);
      hash ^= data[i + 3]!;
      hash = Math.imul(hash, 16777619);
    }
    return `${canvas.width}x${canvas.height}:${(hash >>> 0).toString(16)}`;
  }, canvasSelector);

/**
 * 화면(css px) 직사각형 안의 그려진 픽셀 수. 지우개가 문지른 띠 안·밖을 따로 세는 데 쓴다.
 * 좌표는 viewport 기준 clientX·clientY 이고, 캔버스 안 위치로 바꿔 센다.
 */
export const inkInRect = (
  page: Page,
  canvasSelector: string,
  rect: { x0: number; x1: number; y0: number; y1: number }
) =>
  page.evaluate(
    ({ selector, r }) => {
      const canvas = document.querySelector(
        selector
      ) as HTMLCanvasElement | null;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return -1;
      const box = canvas.getBoundingClientRect();
      const kx = canvas.width / box.width;
      const ky = canvas.height / box.height;
      const x0 = Math.max(0, Math.floor((r.x0 - box.left) * kx));
      const x1 = Math.min(canvas.width, Math.ceil((r.x1 - box.left) * kx));
      const y0 = Math.max(0, Math.floor((r.y0 - box.top) * ky));
      const y1 = Math.min(canvas.height, Math.ceil((r.y1 - box.top) * ky));
      if (x1 <= x0 || y1 <= y0) return 0;
      const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) count++;
      return count;
    },
    { selector: canvasSelector, r: rect }
  );

/** 저장된 필기를 불러오는 중에 그리면 불러온 값이 덮어쓴다. 캔버스 픽셀이 두 번 연속 같을 때까지 기다린다. */
export const waitInkSettled = async (page: Page, canvasSelector: string) => {
  let last = -2;
  let same = 0;
  for (let i = 0; i < 40 && same < 3; i++) {
    const now = await inkPixels(page, canvasSelector);
    same = now === last ? same + 1 : 0;
    last = now;
    await page.waitForTimeout(1000);
  }
};

/** 캔버스를 품은 스크롤 영역(없으면 창)의 스크롤 위치와 스크롤할 수 있는지. 손가락 끌기가 움직일 대상을 그대로 잰다. */
export const scrollState = (page: Page, canvasSelector: string) =>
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

/** 손가락 끌기로 움직인 스크롤을 처음 자리로 되돌린다(다음 조작이 고정 머리줄에 가리지 않게). */
export const scrollToTop = (page: Page, canvasSelector: string) =>
  page.evaluate((selector) => {
    let node = document.querySelector(selector)?.parentElement ?? null;
    while (node) {
      node.scrollTop = 0;
      node = node.parentElement;
    }
    window.scrollTo(0, 0);
  }, canvasSelector);

/** 브라우저가 확대한 배율(visualViewport.scale). 두 손가락 벌리기의 확대 결과다. */
export const zoomScale = (page: Page) =>
  page.evaluate(() => window.visualViewport?.scale ?? 1);

export const box = async (page: Page, testId: string) => {
  const b = await page.getByTestId(testId).boundingBox();
  expect(b, `${testId} 가 화면에 없다`).not.toBeNull();
  return b!;
};

export const shot = async (page: Page, name: string) => {
  fs.mkdirSync(CAPTURE_DIR, { recursive: true });
  await page.screenshot({ path: path.join(CAPTURE_DIR, `${name}.png`) });
};

export const login = async (page: Page, email: string, password: string) => {
  await page.goto('/login?email=1', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(password);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 600_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

/** 스테이징 데이터를 건드리는 쓰기 요청은 막는다(시험은 저장하지 않고 자동 저장·업로드도 서버로 못 가게). */
export const blockWrites = async (page: Page) => {
  await page.route(
    /\/(unit-notes|common\/media|solution-notes|open-challenge|challenges)\b/,
    (route) => {
      const method = route.request().method();
      if (method === 'GET' || method === 'HEAD') return route.continue();
      return route.abort();
    }
  );
};

export const toolbarVisible = async (page: Page, width: number) => {
  for (const id of [
    'edit-tool-pen',
    'edit-tool-eraser',
    'edit-tool-undo',
    'edit-tool-redo',
    'edit-photo-button',
  ]) {
    const b = await box(page, id);
    expect(b.width, `${id} 너비`).toBeGreaterThan(0);
    expect(b.x, `${id} 왼쪽이 화면 안`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, `${id} 오른쪽이 화면 안`).toBeLessThanOrEqual(width);
    await expect(page.getByTestId(id)).toBeVisible();
  }
  // 다시 하기와 사진 사이 구분선(시안 .sep: 폭 1px · 높이 24px)
  const redo = await box(page, 'edit-tool-redo');
  const photo = await box(page, 'edit-photo-button');
  const sep = await box(page, 'edit-toolbar-sep');
  expect(sep.width, '구분선 폭').toBeGreaterThan(0.5);
  expect(sep.width, '구분선 폭').toBeLessThanOrEqual(2);
  expect(sep.height, '구분선 높이').toBeGreaterThanOrEqual(23);
  expect(sep.x, '구분선이 다시 하기 오른쪽').toBeGreaterThanOrEqual(
    redo.x + redo.width - 0.5
  );
  expect(sep.x + sep.width, '구분선이 사진 왼쪽').toBeLessThanOrEqual(
    photo.x + 0.5
  );
};

/**
 * 손가락 입력 한 묶음의 결과를 단언한다: 한 손가락 끌기는 선을 늘리지 않고 스크롤하며,
 * 두 손가락 벌리기는 선을 늘리지 않고 화면을 확대한다(접점 사이 거리 60 → 260px).
 * 확대 배율을 못 재는 환경(데스크톱 에뮬레이션에서 visualViewport 가 고정)이면 사유와 함께 배율 단언만 건너뛴다.
 */
export const assertFingerGestures = async (
  page: Page,
  cdp: CDPSession,
  canvasSelector: string,
  anchor: Pt,
  inkBefore: number
) => {
  const scrollBefore = await scrollState(page, canvasSelector);
  await finger(
    cdp,
    line([anchor[0], anchor[1] + 120], [anchor[0], anchor[1] - 20])
  );
  expect(
    await inkPixels(page, canvasSelector),
    '손가락 한 개로 끌면 선이 늘지 않는다'
  ).toBe(inkBefore);
  if (scrollBefore.can)
    expect(
      (await scrollState(page, canvasSelector)).top,
      '손가락 한 개 끌기로 스크롤된다'
    ).toBeGreaterThan(scrollBefore.top);

  const scaleBefore = await zoomScale(page);
  const { startGap, endGap } = await pinchOut(cdp, anchor);
  expect(endGap, '접점 사이 거리가 실제로 벌어진다').toBeGreaterThan(
    startGap * 2
  );
  expect(
    await inkPixels(page, canvasSelector),
    '두 손가락을 벌려도 선이 늘지 않는다'
  ).toBe(inkBefore);
  await expect
    .poll(() => zoomScale(page), {
      message: '두 손가락을 벌리면 화면이 확대된다(visualViewport.scale)',
    })
    .toBeGreaterThan(scaleBefore + 0.1);
  // 다음 조작이 확대된 화면에 가리지 않게 같은 손짓을 거꾸로(두 손가락 오므리기) 해서 배율을 되돌린다
  await pinchOut(cdp, anchor, endGap, startGap);
  await expect
    .poll(() => zoomScale(page), {
      message: '두 손가락을 오므리면 배율이 돌아온다',
    })
    .toBeLessThan(scaleBefore + 0.05);
};

/**
 * 가려짐 검사: 도구 막대 칸과 저장 단추의 가운데 점을 눌렀을 때 맞는 것이 그 단추 자신(또는 안쪽)인가.
 * 튜토리얼 카드 같은 떠 있는 것이 가리면 elementFromPoint 가 다른 요소를 돌려준다(스테이징 1024 실측, 12-17).
 */
export const notCovered = async (page: Page, ids: string[]) => {
  for (const id of ids) {
    const loc = page.getByTestId(id);
    if ((await loc.count()) === 0) continue;
    const ok = await loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2
      );
      if (!top) return false;
      if (top === el || el.contains(top)) return true;
      (window as unknown as { __cover?: string }).__cover =
        `${top.tagName}[${top.getAttribute('data-testid') ?? ''}] ${(top.textContent ?? '').slice(0, 30)} top=${Math.round(top.getBoundingClientRect().top)}-${Math.round(top.getBoundingClientRect().bottom)} el=${Math.round(r.top)}-${Math.round(r.bottom)} vh=${innerHeight}`;
      // 흐린(disabled) 단추는 눌림을 받지 않아 같은 막대 안의 다른 칸이 잡힐 수 있다. 막대 안이면 가려진 것이 아니다.
      return (
        getComputedStyle(el).pointerEvents === 'none' &&
        Boolean(
          top.closest('[data-testid=edit-tools],[data-testid=note-action-bar]')
        )
      );
    });
    const cover = await page.evaluate(
      () => (window as unknown as { __cover?: string }).__cover ?? ''
    );
    expect(
      ok,
      `${id} 가운데가 다른 것에 가려지지 않는다(가린 것: ${cover})`
    ).toBe(true);
  }
};
