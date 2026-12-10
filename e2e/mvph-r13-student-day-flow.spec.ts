// R13 흐름 J2: 58일 길 → 일차 → 일차 상세 → 개념노트 쓰고 제출 → 완료 창 "이어서 풀기" → 풀이 화면.
// 시안 p58-day: day.solve 는 제출 뒤 완료 창에만 있다(FL-06 은 결함이 아님을 이 흐름으로 확인한다).
// 실행: MVPH_STUDENT_EMAIL, MVPH_PASSWORD + E2E_BASE_URL (playwright.mvph-r13.config.ts)
import { type Page, expect, test } from '@playwright/test';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;

const login = async (page: Page) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 180_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

for (const width of [390, 1024, 1280] as const) {
  test(`[${width}] J2 58일 길 → 일차 → 일차 상세 → 개념노트 제출 → 이어서 풀기로 풀이 화면`, async ({
    browser,
  }) => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
    test.setTimeout(420_000);
    const context = await browser.newContext({
      viewport: { width, height: width < 800 ? 844 : 900 },
    });
    const page = await context.newPage();
    await login(page);
    await page.goto('/dashboard/student/program', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('p58-day-card').first()).toBeAttached({
      timeout: 90_000,
    });
    if (width < 1024) {
      // 1023 이하는 날 카드가 아래 시트로 뜬다: 지금 골라진 날 칸(오늘 또는 했음)을 눌러 연다(시안 p58-path).
      await page.getByRole('button', { name: /^\d+일차 /, pressed: true }).first().click();
    }
    const open = page.getByTestId('p58-day-open').first();
    await expect(open).toBeVisible({ timeout: 60_000 });
    await open.click();
    await page.waitForURL(/\/program\/days\/\d+/, { timeout: 60_000 });
    const dayUrl = new URL(page.url()).pathname;

    if (width < 1024) {
      const noteTab = page.getByRole('button', { name: /^노트$|내 노트|개념노트 쓰기/ }).first();
      if (await noteTab.isVisible().catch(() => false)) await noteTab.click();
    }
    const submit = page.getByRole('button', { name: /개념노트 (제출|냈어요)/ });
    // 그날 데이터를 읽는 동안 버튼은 "개념노트 제출" 이면서 꺼져 있다. 읽기가 끝나(제출 가능 또는 "냈어요")야 판정한다.
    const settle = async () => {
      await expect(submit).toBeVisible({ timeout: 60_000 });
      await expect
        .poll(
          async () => (await submit.isEnabled()) || (await submit.innerText()).includes('냈어요'),
          { timeout: 60_000 }
        )
        .toBe(true);
      return !(await submit.innerText()).includes('냈어요');
    };
    let canSubmit = await settle();
    // 오늘 날이 이미 제출돼 있으면 아직 안 낸 앞 일차(1~3)로 옮겨 같은 흐름을 탄다(시드: r14-revert 가 1~3일차 제출 행을 지운 상태).
    for (const dayNo of [1, 2, 3]) {
      if (canSubmit) break;
      await page.goto(`/dashboard/student/program/days/${dayNo}`, { waitUntil: 'networkidle' });
      if (width < 1024) {
        const noteTab = page.getByRole('button', { name: /^노트$|내 노트|개념노트 쓰기/ }).first();
        await noteTab.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
        if (await noteTab.isVisible().catch(() => false)) await noteTab.click();
      }
      canSubmit = await settle();
    }
    const startUrl = new URL(page.url()).pathname;
    test.skip(!canSubmit, `${dayUrl} 와 1~3일차가 모두 제출돼 있어 완료 창에 닿을 수 없다(시드 필요)`);

    const canvas = page.locator('canvas').first();
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    const x = box.x + box.width * 0.3;
    const y = box.y + box.height * 0.3;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) await page.mouse.move(x + i * 8, y + i * 3, { steps: 2 });
    await page.mouse.up();
    // PRD: 개념노트 제출은 참고 위치를 하나 이상 붙여야 한다(교재 쪽 입력 → 노트에 붙이기).
    const pageInput = page.getByRole('textbox', { name: '교재 쪽' });
    if (!(await pageInput.isVisible().catch(() => false))) {
      const matTab = page.getByRole('tab', { name: /자료/ }).first();
      if (await matTab.isVisible().catch(() => false)) await matTab.click();
    }
    await pageInput.fill('112쪽');
    await page.getByRole('button', { name: '노트에 붙이기' }).click();
    if (width < 1024 && !(await submit.isVisible().catch(() => false))) {
      // 자료 탭으로 옮겨 붙였으면 제출 버튼이 있는 노트 탭으로 돌아온다.
      const back = page.getByRole('tab', { name: /노트/ }).first();
      if (await back.isVisible().catch(() => false)) await back.click();
    }
    await submit.click({ timeout: 30_000 });
    const cont = page.getByTestId('p58-continue-solve');
    await expect(cont).toBeVisible({ timeout: 90_000 });
    const href = await cont.getAttribute('href');
    await cont.click();
    await page.waitForURL((u) => u.pathname !== startUrl, { timeout: 60_000 });
    console.log(`R13-FLOW J2 [${width}] ${startUrl} 제출 → 이어서 풀기 href=${href} → 도착 ${new URL(page.url()).pathname}`);
    expect(new URL(page.url()).pathname).toBe(new URL(href!, page.url()).pathname);
    await context.close();
  });
}

// FL-11: 풀이 화면 주 메뉴 칩 → 시안 목적지(칩마다 이동 URL 실측)
const SOLVE_CHIPS: Array<[string, RegExp]> = [
  ['58일 진행', /\/dashboard\/student\/program$/],
  ['내 노트 전체', /\/dashboard\/student\/unit-notes$/],
  ['N회독', /\/dashboard\/student\/review$/],
  ['레벨 테스트', /\/level$/],
  ['커뮤니티', /\/community$/],
];
for (const width of [390] as const) {
  test(`[${width}] 풀이 화면 주 메뉴 칩이 시안 목적지로 이동한다`, async ({ browser }) => {
    test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
    test.setTimeout(420_000);
    const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 } });
    const page = await context.newPage();
    await login(page);
    const seen: string[] = [];
    for (const [label, re] of SOLVE_CHIPS) {
      await page.goto('/open-challenge/4006', { waitUntil: 'networkidle' });
      const nav = page.getByTestId('solve-main-nav');
      await nav.scrollIntoViewIfNeeded();
      await nav.getByRole('link', { name: label }).click();
      await page.waitForURL(re, { timeout: 90_000 });
      seen.push(`${label}→${new URL(page.url()).pathname}`);
    }
    console.log(`R13-FLOW 풀이 칩 [${width}] ${seen.join(' ; ')}`);
    await context.close();
  });
}
