// PR #867 회귀 계약: 공통 small 버튼은 실제 상자가 44px이고,
// MVP-H 데스크톱 라벨·사이드바 값은 1024px 이상 셸 안에서만 적용된다.
// 실행: MVPH_STUDENT_EMAIL, MVPH_PASSWORD + E2E_BASE_URL (playwright.mvph-r13.config.ts)
import { type Page, expect, test } from '@playwright/test';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;

const collectRuntimeErrors = (page: Page) => {
  const errors: string[] = [];

  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !message.text().startsWith('Failed to load resource:')
    ) {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));

  return errors;
};

const login = async (page: Page) => {
  await page.goto('/login?email=1', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 180_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

for (const width of [390, 820, 1280] as const) {
  test(`[${width}] 공통 small 버튼의 실제 상자는 44px 이상이다`, async ({
    browser,
  }) => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
    });
    const page = await context.newPage();
    const runtimeErrors = collectRuntimeErrors(page);
    await login(page);
    runtimeErrors.length = 0;
    await page.goto('/dashboard/student', { waitUntil: 'networkidle' });

    const smallButton = page
      .locator('[data-odok-shell] .h-control-sm:visible')
      .first();
    await expect(smallButton).toBeVisible({ timeout: 90_000 });
    const box = await smallButton.boundingBox();

    expect(box, 'small 버튼의 실제 경계 상자를 읽어야 한다').not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(runtimeErrors, '영향 화면의 console/page 오류').toEqual([]);
    console.log(`D1-BUTTON [${width}] actual-height=${box!.height}`);
    await context.close();
  });
}

test('[820/1280] 라벨 토큰과 사이드바 글자는 MVP-H 데스크톱 셸 범위에만 적용된다', async ({
  browser,
}) => {
  test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');

  for (const width of [820, 1280] as const) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    const page = await context.newPage();
    const runtimeErrors = collectRuntimeErrors(page);

    await login(page);
    runtimeErrors.length = 0;
    await page.goto('/dashboard/student', { waitUntil: 'networkidle' });
    const outsideShellLabel = await page
      .locator('body')
      .evaluate((body) =>
        getComputedStyle(body).getPropertyValue('--type-label-size').trim()
      );
    expect(outsideShellLabel).toBe('14px');

    const shell = page.locator('[data-odok-shell]');
    await expect(shell).toBeVisible({ timeout: 90_000 });
    const shellLabel = await shell.evaluate((element) =>
      getComputedStyle(element).getPropertyValue('--type-label-size').trim()
    );
    expect(shellLabel).toBe(width >= 1024 ? '15px' : '14px');

    let sidebarFont = 'not-visible';
    if (width >= 1024) {
      const sidebarItem = page
        .locator(
          '[data-testid="odok-sidebar"] nav[aria-label="주요 메뉴"] a:visible'
        )
        .first();
      await expect(sidebarItem).toBeVisible();
      sidebarFont = await sidebarItem.evaluate(
        (element) => getComputedStyle(element).fontSize
      );
      expect(sidebarFont).toBe('15.5px');
    }

    expect(runtimeErrors, '영향 화면의 console/page 오류').toEqual([]);

    console.log(
      `D1-SCOPE [${width}] outside=${outsideShellLabel} shell=${shellLabel} sidebar=${sidebarFont}`
    );
    await context.close();
  }
});
