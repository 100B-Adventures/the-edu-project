// D-c: 학생 '내 노트' 화면의 죽은 클릭 0. 보이는 클릭 대상을 전수로 눌러
// URL 변화·aria 상태 변화·대화상자 중 하나가 없으면 죽은 것으로 센다.
// 실행: 스테이징 학생 계정(MVPH_STUDENT_EMAIL / MVPH_PASSWORD) + E2E_BASE_URL(로컬 실서버 또는 dev)
import { type Page, expect, test } from '@playwright/test';

const EMAIL = process.env.MVPH_STUDENT_EMAIL;
const PASSWORD = process.env.MVPH_PASSWORD;
const NOTES = '/dashboard/student/unit-notes';
const TARGETS = 'a[href], button, [role="tab"], [role="button"]';

const login = async (page: Page) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 60_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const openNotes = async (page: Page) => {
  await page.goto(NOTES, { waitUntil: 'networkidle' });
  await expect(page.getByTestId('notes-page')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('notes-page')).not.toContainText(
    '불러오지 못했어요'
  );
};

const stateOf = (page: Page) =>
  page.evaluate(() => ({
    url: location.pathname + location.search,
    aria: [
      ...document.querySelectorAll(
        '[aria-selected],[aria-pressed],[aria-expanded]'
      ),
    ]
      .map((e) =>
        [
          e.getAttribute('aria-selected'),
          e.getAttribute('aria-pressed'),
          e.getAttribute('aria-expanded'),
        ].join('/')
      )
      .join(','),
    dialogs: document.querySelectorAll('[role="dialog"]').length,
    focus: document.activeElement?.getAttribute('data-testid') ?? '',
  }));

test.describe('mvp-h 내 노트 클릭 전수 (D-c)', () => {
  test.skip(!EMAIL || !PASSWORD, 'MVPH_STUDENT_EMAIL / MVPH_PASSWORD 필요');

  for (const width of [390, 1024]) {
    test(`내 노트 보이는 클릭 대상 전부가 반응한다 @${width}`, async ({
      page,
    }) => {
      test.setTimeout(480_000);
      await page.setViewportSize({ width, height: width < 800 ? 844 : 768 });
      await login(page);
      await openNotes(page);

      const count = await page
        .getByTestId('notes-page')
        .locator(TARGETS)
        .evaluateAll(
          (els) =>
            els.filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            }).length
        );
      expect(count, '클릭 대상이 하나도 안 보인다').toBeGreaterThan(0);

      const dead: string[] = [];
      const cardDestinations: string[] = [];
      for (let i = 0; i < count; i += 1) {
        await openNotes(page);
        const visible = page
          .getByTestId('notes-page')
          .locator(TARGETS)
          .filter({ visible: true });
        const target = visible.nth(i);
        const label = (
          (await target.getAttribute('aria-label')) ||
          (await target.innerText()) ||
          ''
        )
          .replace(/\s+/g, ' ')
          .slice(0, 40);
        const disabled = await target.isDisabled();
        // 이미 고른 탭을 다시 누르면 상태가 그대로인 것이 맞다(죽은 것이 아니다).
        const alreadyOn =
          (await target.getAttribute('aria-selected')) === 'true' ||
          (await target.getAttribute('aria-pressed')) === 'true';
        const isCard = /노트 열기|첫 노트 쓰기/.test(label);
        const before = await stateOf(page);
        await target.scrollIntoViewIfNeeded();
        await target.click({ timeout: 10_000 });
        if (isCard) {
          // 첫 방문은 개발 서버가 화면을 컴파일하느라 늦다. 늦는 것과 죽은 것을 가른다.
          await page
            .waitForURL((u) => u.pathname !== before.url.split('?')[0], {
              timeout: 20_000,
            })
            .catch(() => undefined);
        }
        await page.waitForTimeout(800);
        const after = await stateOf(page);
        const moved = after.url !== before.url;
        const changed =
          moved ||
          after.aria !== before.aria ||
          after.dialogs !== before.dialogs ||
          after.focus !== before.focus;
        // 단원 카드는 선택 표시만 바뀌는 것으로는 부족하고 URL 이 바뀌어야 산다.
        if (disabled || (isCard ? !moved : !changed && !alreadyOn))
          dead.push(`#${i} ${label}`);
        if (moved && isCard) {
          cardDestinations.push(after.url);
          // 목적 화면이 실제로 열리고 오류가 아니다
          await expect(page.getByTestId('note-viewer')).toBeVisible({
            timeout: 30_000,
          });
        }
      }
      expect(dead, `죽은 클릭: ${dead.join(' | ')}`).toEqual([]);
      for (const url of cardDestinations) {
        expect(url).toMatch(/^\/dashboard\/student\/unit-notes\/\d+/);
      }
    });
  }
});
