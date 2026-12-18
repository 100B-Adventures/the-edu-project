// 사진 개체 실입력 시험 도구(PR-3). 사진 올리기 서버 3곳(presign-batch·PUT·photo-urls)과 판 저장·다시 읽기를 이 파일이 흉내 낸다.
// 스테이징 데이터는 건드리지 않는다: 쓰기는 blockWrites 가 막고, 여기서 mock 으로 대체한 경로만 응답한다.
import { type Locator, type Page, expect } from '@playwright/test';

import { box, shot } from './pointer-input';

export type Rect = { x: number; y: number; width: number; height: number };

/** 가로 1600 세로 1200 짜리 시험 사진(PNG). 브라우저 캔버스로 만들어 바이트로 돌려받는다. */
export const makePhoto = async (page: Page, color = '#3b82f6') => {
  const dataUrl = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 1600, 1200);
    ctx.fillStyle = '#fff';
    ctx.fillRect(80, 80, 480, 320);
    return canvas.toDataURL('image/png');
  }, color);
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
};

export type PhotoServer = {
  /** 저장 요청으로 들어온 판 JSON 들(오래된 것부터). */
  versions: string[];
  versionPosts: () => number;
  /** 붙여 올린 사진 수(PUT 횟수 중 사진). */
  photoPuts: () => number;
  /** 다시 읽을 때 돌려줄 판(없으면 실제 서버 응답을 그대로 쓴다). */
  setServedVersion: (handwriting: string | null) => void;
  /** 보이는 주소를 못 받게(R2 읽기 실패 흉내) */
  failPhotoFetch: (on: boolean) => void;
};

const png1 = (page: Page) => makePhoto(page, '#16a34a');

export const mockPhotoServer = async (page: Page): Promise<PhotoServer> => {
  const versions: string[] = [];
  let puts = 0;
  let posts = 0;
  let served: string | null = null;
  let failFetch = false;
  let mediaSeq = 0;
  const media = new Map<string, Buffer>();
  const bytes = await png1(page);

  await page.route(/\/common\/media\/presign-batch/, async (route) => {
    const body = JSON.parse(route.request().postData() ?? '{}') as {
      mediaAssetList?: Array<{ targetType?: string }>;
    };
    const list = (body.mediaAssetList ?? []).map(() => {
      mediaSeq += 1;
      return {
        id: 9000 + mediaSeq,
        mediaId: `e2e-media-${mediaSeq}`,
        uploadUrl: `${new URL(page.url()).origin}/__e2e_put/e2e-media-${mediaSeq}`,
        headers: { 'Content-Type': 'image/jpeg' },
      };
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 200,
        message: 'ok',
        data: { mediaAssetList: list },
      }),
    });
  });
  await page.route(/__e2e_put\//, async (route) => {
    const id = route.request().url().split('/').pop() ?? '';
    media.set(id, route.request().postDataBuffer() ?? bytes);
    puts += 1;
    await route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      body: '',
    });
  });
  await page.route(/__e2e_get\//, async (route) => {
    if (failFetch) return route.abort();
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: bytes,
    });
  });
  await page.route(/\/pages\/\d+\/photo-urls/, async (route) => {
    const body = JSON.parse(route.request().postData() ?? '{}') as {
      mediaIds?: string[];
    };
    const urls = Object.fromEntries(
      (body.mediaIds ?? []).map((id) => [
        id,
        `${new URL(page.url()).origin}/__e2e_get/${id}`,
      ])
    );
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 200,
        message: 'ok',
        data: { urls, expiresAt: null },
      }),
    });
  });
  await page.route(/\/pages\/\d+\/versions/, async (route) => {
    const method = route.request().method();
    if (method === 'POST') {
      posts += 1;
      const hw = (
        JSON.parse(route.request().postData() ?? '{}') as {
          handwriting?: string;
        }
      ).handwriting;
      if (hw) versions.push(hw);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 200,
          message: 'ok',
          data: { id: 700 + posts, versionNo: 100 + posts },
        }),
      });
    }
    if (served === null) return route.continue();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 200,
        message: 'ok',
        data: [{ id: 701, versionNo: 101, handwriting: served }],
      }),
    });
  });

  return {
    versions,
    versionPosts: () => posts,
    photoPuts: () => puts,
    setServedVersion: (hw) => {
      served = hw;
    },
    failPhotoFetch: (on) => {
      failFetch = on;
    },
  };
};

export const photos = (page: Page) => page.getByTestId('note-photo');

export const selectedPhoto = (page: Page) =>
  page.locator('[data-testid=note-photo][data-selected=true]');

/** 사진 버튼 → 창 → 앨범 입력으로 사진 한 장 붙이고, 개체가 생길 때까지 기다린다. */
export const attachPhoto = async (page: Page, expectedCount: number) => {
  const buffer = await makePhoto(page);
  await page.getByTestId('edit-photo-button').click();
  const input = page.getByTestId('photo-capture-album-input');
  await input.setInputFiles({
    name: 'paper.png',
    mimeType: 'image/png',
    buffer,
  });
  await expect(photos(page)).toHaveCount(expectedCount);
};

/** 화면 가운데로 올린다(아래 떠 있는 도구 막대가 사진을 가리지 않게). 누르기 전에만 쓴다 — 쓰면 위치가 바뀌므로 그 뒤에 다시 잰다. */
export const reveal = (locator: Locator) =>
  locator.evaluate((el) =>
    el.scrollIntoView({ block: 'center', inline: 'center' })
  );

/** 사진 자리를 잰다. 저장 뒤 서버 판을 다시 읽어 사진 요소가 다시 그려지는 순간에는 다시 시도한다. */
export const rectOf = async (locator: Locator): Promise<Rect> => {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await locator.scrollIntoViewIfNeeded({ timeout: 3000 });
      const b = await locator.boundingBox();
      if (b) return b;
    } catch (error) {
      last = error;
    }
    await locator.page().waitForTimeout(300);
  }
  throw last ?? new Error('사진 자리를 못 잰다');
};

export const paperRect = (page: Page) => box(page, 'note-ink-layer');

/** 마우스로 끌기(눌림 → 이동 → 뗌). */
export const dragMouse = async (
  page: Page,
  from: [number, number],
  to: [number, number],
  steps = 10
) => {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps });
  await page.mouse.up();
};

export const centerOf = (r: Rect): [number, number] => [
  r.x + r.width / 2,
  r.y + r.height / 2,
];

export const snap = shot;
