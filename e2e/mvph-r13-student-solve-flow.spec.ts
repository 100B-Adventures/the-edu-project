// R13 FL-07·FL-21: 풀이 화면 보기 전환 네 칸(시안 solve.html:521)과 펜 입력이 눌려서 실제로 바뀐다.
// 실행: MVPH_STUDENT_EMAIL, MVPH_PASSWORD + E2E_BASE_URL (playwright.mvph-r13.config.ts)
import { type Page, expect, test } from '@playwright/test';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;

const login = async (page: Page) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 180_000 }),
    page.keyboard.press('Enter'),
  ]);
};

const canvasRect = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector('canvas')!.getBoundingClientRect();
    return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}`;
  });

for (const width of [390, 1280] as const) {
  test(`[${width}] 풀이 화면: 보기 전환 네 칸이 모두 눌리고 펜으로 쓰면 잉크가 생긴다`, async ({ browser }) => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
    test.setTimeout(420_000);
    const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 } });
    const page = await context.newPage();
    await login(page);
    await page.goto('/open-challenge/4006', { waitUntil: 'networkidle' });
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 90_000 });

    const seen: string[] = [`초기 ${await canvasRect(page)}`];
    for (const name of ['문제 크게', '반반', '풀이 크게', '시험지형']) {
      const tab = page.getByRole('tab', { name, exact: true });
      // 다른 칸(더보기 버튼 등)이 가리면 사용자는 못 누른다: 가운데 점의 맨 위 요소가 이 칸 자신이어야 한다.
      const covered = await tab.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(top === el || el.contains(top));
      });
      expect(covered, `${name} 칸이 다른 요소에 가려지지 않는다`).toBe(false);
      await tab.click({ timeout: 15_000 });
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      seen.push(`${name} ${await canvasRect(page)}`);
    }

    // 펜: 화면 안(보이는 칸)에 쓰면 캔버스에 잉크가 남는다.
    const canvas = page.locator('canvas').first();
    const box = (await canvas.boundingBox())!;
    const x = box.x + box.width * 0.5;
    const y = box.y + Math.min(box.height * 0.5, 300);
    const ink = () =>
      page.evaluate(() => {
        let n = 0;
        document.querySelectorAll('canvas').forEach((cv) => {
          const d = (cv as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n += 1;
        });
        return n;
      });
    const before = await ink();
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) await page.mouse.move(x + i * 8, y + i * 3, { steps: 2 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    const after = await ink();
    console.log(`R13-FLOW 풀이 보기·펜 [${width}] ${seen.join(' | ')} | 잉크 ${before}→${after}`);
    expect(after).toBeGreaterThan(before);
    await context.close();
  });
}
