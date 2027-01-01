import { type Page, expect, test } from '@playwright/test';

test.setTimeout(240_000);

/**
 * mvp-h QA1: 공개 피드 우수 띠 · 학생 오늘 화면 받은 것 카드의 사용자 경로.
 * 실서버(E2E_BASE_URL) + 개발 DB, 계정은 MVPH_* 환경변수(스테이징 스모크 계정). 값은 파일에 두지 않는다.
 * 판정(product-lane-rules done_rule ①): 누르면 도달, 4xx5xx 0, 콘솔 오류 0, 새로고침 뒤 유지.
 */
const email = process.env.MVPH_STUDENT_EMAIL;
const password = process.env.MVPH_PASSWORD;

const watch = (page: Page) => {
  const bad: string[] = [];
  page.on('response', (r) => {
    // N11·N12 는 apidev 에 아직 배포 전이면 404 다(화면은 예전 목록으로 대신 그린다). 배포 뒤에는 이 예외를 뺀다.
    const pendingDeploy =
      r.status() === 404 && /\/student\/today\/(received|tasks)$/.test(r.url());
    if (r.status() >= 400 && !pendingDeploy && !r.url().includes('/_next/'))
      bad.push(`${r.status()} ${r.url()}`);
  });
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    // 개발 서버의 HMR 웹소켓 연결 실패는 제품 오류가 아니라 서버 종류 차이라 제외한다.
    if (
      m.type() === 'error' &&
      !m.text().includes('webpack-hmr') &&
      !/status of 404/.test(
        m.text()
      ) /* 위 N11·N12 배포 전 404 의 브라우저 줄 */
    )
      consoleErrors.push(m.text());
  });
  return { bad, consoleErrors };
};

for (const width of [1440, 390]) {
  test.describe(`mvp-h QA1 사용자 경로 @${width}`, () => {
    test.use({ viewport: { width, height: 900 } });
    test.skip(
      process.env.MVP_H_EVIDENCE_PHASE === 'off',
      '셸 전용: 셸이 꺼지면 /community 는 404 다. 셸 켜짐 단계에서 돈다.'
    );

    test(`pub.feed: 우수 띠 카드 → 노트 화면 (새로고침 뒤 유지) @${width}`, async ({
      page,
    }) => {
      const { bad, consoleErrors } = watch(page);
      await page.goto('/community');
      const card = page.locator('[data-testid="feed-best-card"] a').first();
      await expect(card).toBeVisible({ timeout: 60_000 });
      await page.reload();
      await expect(card).toBeVisible({ timeout: 60_000 });
      await card.click();
      await page.waitForURL(/\/community\/notes\/\d+/, { timeout: 60_000 });
      await expect(
        page.locator('[data-testid="mvp-h-slice3-page"]')
      ).toBeVisible({ timeout: 60_000 });
      expect(bad).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });

    test(`day.today: 받은 것 카드 → 수업 화면, 기분 칩 토글, 전체 보기 @${width}`, async ({
      page,
    }) => {
      test.skip(!email || !password, 'MVPH_* 계정 환경변수 없음');
      const { bad, consoleErrors } = watch(page);
      await page.goto('/login?email=1');
      await page.getByTestId('login-email-input').fill(email as string);
      await page.getByTestId('login-password-input').fill(password as string);
      await Promise.all([
        page.waitForURL((u) => !u.pathname.startsWith('/login'), {
          timeout: 60_000,
        }),
        page.keyboard.press('Enter'),
      ]);
      await page.goto('/dashboard/student');
      const region = page.locator('section[aria-label="받은 것"]');
      await expect(region.locator('img').first()).toBeVisible({
        timeout: 60_000,
      });
      // 기분 칩은 켜짐 상태(aria-pressed)가 바뀐다. 주소·본문이 안 바뀌어 S14 클릭 판정이 놓치는 오탐 자리.
      const chip = page.getByTestId('student-retrospect-mood-proud');
      await expect(chip).toHaveAttribute('aria-pressed', 'false');
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'false');
      // 오늘 할 일 줄 목록(대조표 #23·#24): 첫 줄이 펴진 채 시작, 줄을 누르면 그 줄만 펴지고 행동 버튼이 간다.
      const list = page.getByTestId('today-task-list');
      await expect(list).toBeVisible({ timeout: 60_000 });
      const rows = list.getByTestId('today-task-row');
      await expect(rows.first()).toHaveAttribute('data-open', 'true');
      const reviewRow = rows.filter({ hasText: '오늘 다시 볼 문제' });
      // 줄 머리를 누르면 접히고 다시 누르면 펴진다(한 줄만 펴지는 아코디언).
      await reviewRow.locator('button').first().click();
      await expect(reviewRow).toHaveAttribute('data-open', 'false');
      await reviewRow.locator('button').first().click();
      await expect(reviewRow).toHaveAttribute('data-open', 'true');
      await reviewRow.getByRole('link', { name: 'N회독 열기' }).click();
      await page.waitForURL(/\/dashboard\/student\/review/, {
        timeout: 60_000,
      });
      await page.goto('/dashboard/student');
      // 전체 보기 → 내 노트
      await region.getByRole('link', { name: '전체 보기' }).click();
      await page.waitForURL(/\/dashboard\/student\/unit-notes/, {
        timeout: 60_000,
      });
      await page.goto('/dashboard/student');
      await page.reload();
      await region.locator('[data-testid="received-card"] a').first().click();
      await page.waitForURL(/\/study-rooms\/\d+\/note/, { timeout: 60_000 });
      expect(bad).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  });
}
