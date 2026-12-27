// R13 공개 화면 흐름(비회원): FL-22 공개 노트 피드 연결, FDD HM6(칼럼 더 보기 /board 0).
// 실행: E2E_BASE_URL + playwright.mvph-r13.config.ts. 로그인 불필요.
import { expect, test } from '@playwright/test';

const WIDTHS = [390, 1024, 1280] as const;

for (const width of WIDTHS) {
  test(`[${width}] 홈의 "다른 학생 노트 찾기"는 공개 노트 피드(/community)로 가고, 칼럼 "더 보기"는 /board 가 아니다`, async ({
    browser,
  }) => {
    test.skip(
      process.env.MVP_H_EVIDENCE_PHASE === 'off',
      '셸 전용: 셸이 꺼지면 홈이 옛 포털 화면이라 이 영역이 없다. 셸 켜짐 단계에서 돈다.'
    );
    test.setTimeout(240_000);
    const context = await browser.newContext({
      viewport: { width, height: width < 800 ? 844 : 900 },
    });
    // 첫 방문 전자책 안내 창(home-ebook-notice)은 7일 숨김 값을 미리 넣어 클릭을 가리지 않게 한다.
    await context.addInitScript(() => {
      window.localStorage.setItem(
        'odok.home.ebook-notice.hide-until',
        String(Date.now() + 7 * 86_400_000)
      );
    });
    const page = await context.newPage();
    await page.goto('/', { waitUntil: 'networkidle' });
    const finder = page.getByRole('region', { name: '다른 학생 노트 찾기' });
    await expect(finder).toBeVisible({ timeout: 90_000 });
    const hrefs = await finder
      .locator('a')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    process.stdout.write(
      `R13-FLOW [${width}] 다른 학생 노트 찾기 링크 ${JSON.stringify(hrefs)}\n`
    );
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toBe('/community');
    const more = page
      .getByTestId('home-columns')
      .getByRole('link', { name: '더 보기' });
    if (await more.count()) {
      const href = await more.first().getAttribute('href');
      process.stdout.write(`R13-FLOW [${width}] 칼럼 더 보기 ${href}\n`);
      expect(href).not.toMatch(/^\/board/);
    }
    await finder.locator('a').first().click();
    await page.waitForURL(/\/community(\?|$)/, { timeout: 60_000 });
    await context.close();
  });
}
