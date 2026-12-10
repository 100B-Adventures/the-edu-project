// 노트 상세: 시안 v3.1.9 note.view 와 같은 폭에서 요소별로 잰 값(회장 12-10 20:30)을 시험으로 남긴다.
// 시안 값 출처: scripts/measure-note-view.mjs proto <폭> (note-view.html 의 .meta h1·.paper·.nav·.fab·.acts).
// T-ELM-NV-MEASURE: 시안과 다르면 실패한다. 전체 화면(T-ELM-NV-FULL)은 종이가 화면을 채우고 막대가 화면 안에 있어야 한다.
import { type Page, expect, test } from '@playwright/test';

const EMAIL = process.env.MVPH_STUDENT_EMAIL;
const PASSWORD = process.env.MVPH_PASSWORD;
const NOTE = process.env.NOTE_PATH || '/dashboard/student/unit-notes/16?pageId=4644';
const WIDTHS = [390, 1024, 1280] as const;

const login = async (page: Page) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 180_000 }),
    page.keyboard.press('Enter'),
  ]);
};

const css = (page: Page, sel: string) =>
  page.locator(sel).first().evaluate((el) => {
    const s = getComputedStyle(el);
    return { fs: s.fontSize, fw: s.fontWeight, color: s.color, h: el.getBoundingClientRect().height };
  });

for (const w of WIDTHS) {
  test(`T-ELM-NV-MEASURE 노트 상세 글자·굵기·색이 시안과 같다 (${w})`, async ({ page }) => {
    test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
    await page.setViewportSize({ width: w, height: 900 });
    await login(page);
    await page.goto(NOTE, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('note-view-stage').waitFor({ timeout: 180_000 });
    const h1 = await css(page, 'h1');
    expect(h1.fw).toBe('900');
    expect(h1.fs).toBe(w >= 1024 ? '22px' : '20px');
    expect(await page.locator('h1').first().innerText()).toContain('개념노트');
    const meta = await css(page, '[data-testid=note-meta]');
    expect(meta).toMatchObject({ fs: '13.5px', fw: '700', color: 'rgb(107, 114, 128)' });
    expect(await page.getByTestId('note-meta').innerText()).toContain('편집 중 · 자동 저장');
    if (w >= 1024) {
      const on = await css(page, '[data-testid=odok-sidebar] a[aria-current=page]');
      expect(on).toMatchObject({ fs: '15.5px', color: 'rgb(184, 56, 15)', h: 44 });
      const sub = await page.getByTestId('shell-sub').innerText();
      expect(sub.length).toBeGreaterThan(0);
    }
  });

  test(`T-ELM-NV-FULL 전체 화면이면 종이 영역이 화면 전체이고 막대는 화면 안에 있다 (${w})`, async ({ page }) => {
    test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
    await page.setViewportSize({ width: w, height: 900 });
    await login(page);
    await page.goto(NOTE, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('note-full-view').waitFor({ timeout: 180_000 });
    await page.getByTestId('note-full-view').click();
    const stage = await page.getByTestId('note-view-stage').boundingBox();
    expect(stage).toMatchObject({ x: 0, y: 0, width: w, height: 900 });
    const bar = await page.getByTestId('note-action-bar').boundingBox();
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(900);
    expect(bar!.x).toBeGreaterThanOrEqual(0);
    expect(bar!.x + bar!.width).toBeLessThanOrEqual(w);
    await expect(page.getByTestId('odok-sidebar')).toBeHidden();
    for (const b of await page.getByTestId('note-action-bar').locator('button').all()) {
      const svg = await b.locator('svg').first().boundingBox();
      expect(svg!.width).toBeGreaterThanOrEqual(16);
    }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('note-view-stage')).toHaveAttribute('data-full', 'false');
  });
}
