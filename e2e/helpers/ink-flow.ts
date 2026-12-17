// 노트 상세·노트 쓰기·문제 풀이가 같은 부품이라 같은 한 바퀴를 돈다:
// 펜 → 마우스 → 펜 → 지우개(부분 지우기) → 되돌리기 4번 → 다시 하기 4번 → 키보드 → 새 획 뒤 다시 하기 비움.
// 판정은 단추 상태가 아니라 캔버스 해시·띠 안팎 픽셀(내용 결과)이다.
import { type CDPSession, type Page, expect } from '@playwright/test';

import {
  type Pt,
  inkHash,
  inkInRect,
  inkPixels,
  line,
  pen,
} from './pointer-input';

export type InkFlowOptions = {
  canvas: string;
  /** 종이 위 비어 있는 곳의 왼쪽 위(viewport 좌표). 이 점에서 오른쪽 아래로 그린다. */
  origin: Pt;
  /** 종이 폭(css px) */
  paperWidth: number;
  label: string;
};

const button = (page: Page, id: string) => page.getByTestId(id);

export const inkRoundTrip = async (
  page: Page,
  cdp: CDPSession,
  { canvas, origin, paperWidth, label }: InkFlowOptions
) => {
  const [ox, oy] = origin;
  const w = paperWidth;
  const undo = button(page, 'edit-tool-undo');
  const redo = button(page, 'edit-tool-redo');
  const hashNow = () => inkHash(page, canvas);
  const settle = async (want?: string) => {
    if (want) {
      await expect
        .poll(hashNow, { message: `${label}: 캔버스가 기대한 모양이다` })
        .toBe(want);
      return want;
    }
    await page.waitForTimeout(250);
    return hashNow();
  };

  const pixels0 = await inkPixels(page, canvas);
  const s: string[] = [await hashNow()];

  // 1) 펜 끝으로 대각선 한 획
  await pen(cdp, line([ox + w * 0.2, oy], [ox + w * 0.7, oy + 60]));
  await expect
    .poll(() => inkPixels(page, canvas), { message: `${label}: 펜 획` })
    .toBeGreaterThan(pixels0 + 50);
  s.push(await settle());
  expect(s[1], `${label}: 펜 획 뒤 해시가 바뀐다`).not.toBe(s[0]);

  // 2) 마우스로 한 획(pointerType mouse)
  await page.mouse.move(ox + w * 0.25, oy + 62);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++)
    await page.mouse.move(ox + w * (0.25 + 0.4 * (i / 12)), oy + 62 + i);
  await page.mouse.up();
  s.push(await settle());
  expect(s[2], `${label}: 마우스 획 뒤 해시가 바뀐다`).not.toBe(s[1]);

  // 3) 가로 획 하나를 긋고, 그 가운데를 지우개로 문지른다(부분 지우기)
  const lineY = oy + 110;
  const x0 = ox + w * 0.2;
  const x1 = ox + w * 0.7;
  await pen(cdp, line([x0, lineY], [x1, lineY]));
  s.push(await settle());
  const xm = ox + w * 0.45;
  const band = { x0: xm - 5, x1: xm + 5, y0: lineY - 8, y1: lineY + 8 };
  const left = { x0: x0 - 6, x1: xm - 16, y0: lineY - 8, y1: lineY + 8 };
  const right = { x0: xm + 16, x1: x1 + 6, y0: lineY - 8, y1: lineY + 8 };
  const inBefore = await inkInRect(page, canvas, band);
  const leftBefore = await inkInRect(page, canvas, left);
  const rightBefore = await inkInRect(page, canvas, right);
  expect(inBefore, `${label}: 지우기 전 띠 안에 획이 있다`).toBeGreaterThan(20);

  await button(page, 'edit-tool-eraser').click();
  await expect(button(page, 'edit-tool-eraser')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await pen(cdp, line([xm, lineY - 30], [xm, lineY + 30], 16));
  await expect
    .poll(() => inkInRect(page, canvas, band), {
      message: `${label}: 문지른 띠 안 획이 없다`,
    })
    .toBe(0);
  const leftAfter = await inkInRect(page, canvas, left);
  const rightAfter = await inkInRect(page, canvas, right);
  expect(
    Math.abs(leftAfter - leftBefore) / leftBefore,
    `${label}: 띠 밖(왼쪽) 획은 남는다(변화 ≤ 2%)`
  ).toBeLessThanOrEqual(0.02);
  expect(
    Math.abs(rightAfter - rightBefore) / rightBefore,
    `${label}: 띠 밖(오른쪽) 획은 남는다(변화 ≤ 2%)`
  ).toBeLessThanOrEqual(0.02);
  s.push(await settle());
  expect(s[4], `${label}: 지운 뒤 해시가 바뀐다`).not.toBe(s[3]);

  // 4) 펜으로 돌아오기: 창은 열리지 않는다
  await button(page, 'edit-tool-pen').click();
  await expect(page.getByTestId('edit-pen-popover')).toHaveCount(0);

  // 5) 되돌리기 4번 = 한 번에 하나씩 원복 / 다시 하기 4번 = 한 번에 하나씩 재적용
  await expect(undo).toBeEnabled();
  for (let k = 1; k <= 4; k++) {
    await undo.click();
    await settle(s[4 - k]);
  }
  await expect(undo, `${label}: 기록이 0이면 되돌리기가 흐리다`).toBeDisabled();
  await expect(redo).toBeEnabled();
  for (let k = 1; k <= 4; k++) {
    await redo.click();
    await settle(s[k]);
  }
  await expect(redo, `${label}: 다시 하기를 다 쓰면 흐리다`).toBeDisabled();

  // 6) 키보드: Ctrl+Z, Ctrl+Shift+Z
  await page.keyboard.press('Control+z');
  await settle(s[3]);
  await page.keyboard.press('Control+Shift+z');
  await settle(s[4]);

  // 7) 되돌린 뒤 새 획을 그으면 다시 하기가 비워진다
  await undo.click();
  await settle(s[3]);
  await expect(redo).toBeEnabled();
  await pen(cdp, line([ox + w * 0.3, oy + 150], [ox + w * 0.6, oy + 160]));
  await expect.poll(hashNow).not.toBe(s[3]);
  await expect(
    redo,
    `${label}: 새 획 뒤에는 다시 하기 기록이 비어 흐리다`
  ).toBeDisabled();

  // 8) 빈 곳을 지우개로 문질러도 변화·기록이 없다
  const before = await hashNow();
  const undoCountProbe = await undo.isEnabled();
  await button(page, 'edit-tool-eraser').click();
  await pen(cdp, line([ox + w * 0.8, oy + 200], [ox + w * 0.85, oy + 230]));
  await page.waitForTimeout(250);
  expect(await hashNow(), `${label}: 빈 곳 문지름은 화면 변화가 없다`).toBe(
    before
  );
  expect(await undo.isEnabled()).toBe(undoCountProbe);
  await undo.click();
  await expect
    .poll(hashNow, {
      message: `${label}: 빈 문지름은 기록을 만들지 않아 되돌리기는 새 획만 되돌린다`,
    })
    .toBe(s[3]);
  await button(page, 'edit-tool-pen').click();
};
