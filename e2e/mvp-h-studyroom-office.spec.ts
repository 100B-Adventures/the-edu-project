import { type Page, expect, test } from '@playwright/test';

/**
 * 스터디룸 3.0 교무실: 주요 버튼을 실제로 눌러 화면이 바뀌는지 본다(죽은 버튼 방어).
 * 실서버(로컬 next start, NEXT_PUBLIC_MVPH_SHELL=on) + 스테이징 백엔드 + 스테이징 계정.
 * 쓰기 1건: 공지 쓰기 경로(스테이징 방 759에 시험 공지 1건).
 * 환경: MVPH_TEACHER_EMAIL, MVPH_STUDENT_EMAIL, MVPH_PASSWORD, S_ROOM(기본 759)
 */
const ROOM = Number(process.env.S_ROOM || 759);
const PASSWORD = process.env.MVPH_PASSWORD || '';

const login = async (page: Page, email: string) => {
  await page.goto('/login?email=1', { waitUntil: 'load' });
  const emailInput = page.getByTestId('login-email-input');
  const passwordInput = page.getByTestId('login-password-input');
  // 하이드레이션 전에 채우면 React 가 값을 비운다. 값이 남을 때까지 다시 채운다.
  await expect(async () => {
    await emailInput.fill(email);
    await passwordInput.fill(PASSWORD);
    await expect(emailInput).toHaveValue(email, { timeout: 1000 });
    await expect(passwordInput).toHaveValue(PASSWORD, { timeout: 1000 });
  }).toPass({ timeout: 60000 });
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), {
      timeout: 60000,
    }),
    passwordInput.press('Enter'),
  ]);
};

const tab = (page: Page, name: string) =>
  page.getByRole('tablist', { name: '교무실 탭' }).getByRole('tab', { name });

/** 머리 요약 응답이 성공하면 구성원 줄이, 실패하면 다시 불러오기 버튼이 보인다. 둘 중 하나가 곧 상태다. */
const summaryState = async (page: Page) => {
  const strip = page.getByTestId('office-member-strip');
  const retry = page
    .getByTestId('office-frame')
    .getByRole('button', { name: '다시 불러오기' })
    .first();
  await expect(strip.or(retry)).toBeVisible({ timeout: 30000 });
  return (await strip.isVisible()) ? 'ok' : 'error';
};

test.describe.configure({ mode: 'serial' });

test.describe('교무실(선생님)', () => {
  test.skip(!process.env.MVPH_TEACHER_EMAIL, 'MVPH_TEACHER_EMAIL 필요');

  test('탭 네 칸을 누르면 주소와 선택 상태와 본문이 바뀐다', async ({
    page,
  }) => {
    await login(page, process.env.MVPH_TEACHER_EMAIL!);
    await page.goto(`/study-rooms/${ROOM}/note`);
    await expect(page.getByTestId('office-frame')).toBeVisible();
    await expect(tab(page, '강의')).toHaveAttribute('aria-selected', 'true');

    const main = page.getByTestId('office-main');
    const before = await main.innerText();
    await tab(page, '과제').click();
    await page.waitForURL(`**/study-rooms/${ROOM}/homework`);
    await expect(tab(page, '과제')).toHaveAttribute('aria-selected', 'true');
    await expect(tab(page, '강의')).toHaveAttribute('aria-selected', 'false');
    await expect.poll(() => main.innerText()).not.toBe(before);

    await tab(page, '공지').click();
    await page.waitForURL(`**/study-rooms/${ROOM}/notice`);
    await expect(page.getByTestId('notice-list')).toBeVisible();

    await tab(page, '질문').click();
    await page.waitForURL(`**/study-rooms/${ROOM}/qna`);
    await expect(tab(page, '질문')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('notice-list')).toHaveCount(0);
  });

  test('공지 쓰기 버튼은 입력 칸을 열고 취소는 닫는다', async ({ page }) => {
    await login(page, process.env.MVPH_TEACHER_EMAIL!);
    await page.goto(`/study-rooms/${ROOM}/notice`);
    await expect(page.getByTestId('notice-list')).toBeVisible();
    const open = page.getByTestId('notice-write-open');
    await expect(open).toBeVisible({ timeout: 30000 });
    await expect(page.getByLabel('공지 제목')).toHaveCount(0);
    await open.click();
    await expect(page.getByLabel('공지 제목')).toBeVisible();
    await expect(page.getByLabel('공지 내용')).toBeVisible();
    await page.getByRole('button', { name: '취소' }).click();
    await expect(page.getByLabel('공지 제목')).toHaveCount(0);
  });

  test('사용자 경로: 공지 탭 → 공지 쓰기 → 제목·내용 입력 → 올리기 → 목록에 새 공지가 보인다', async ({
    page,
  }) => {
    await login(page, process.env.MVPH_TEACHER_EMAIL!);
    await page.goto(`/study-rooms/${ROOM}/note`);
    await tab(page, '공지').click();
    await page.waitForURL(`**/study-rooms/${ROOM}/notice`);
    await page.getByTestId('notice-write-open').click({ timeout: 30000 });
    const title = `E2E 공지 ${Date.now()}`;
    await page.getByLabel('공지 제목').fill(title);
    await page.getByLabel('공지 내용').fill('교무실 사용자 경로 시험 글');
    await page.getByRole('button', { name: '공지 올리기' }).click();
    // 성공하면 입력 칸이 닫히고 목록에 새 제목이 나온다.
    await expect(page.getByLabel('공지 제목')).toHaveCount(0, {
      timeout: 30000,
    });
    await expect(
      page.getByTestId('notice-list').getByText(title).first()
    ).toBeVisible({ timeout: 30000 });
  });

  test('방 관리 버튼은 서랍을 열고 닫는다', async ({ page }) => {
    await login(page, process.env.MVPH_TEACHER_EMAIL!);
    await page.goto(`/study-rooms/${ROOM}/homework`);
    await page.getByRole('button', { name: '방 관리' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('방 관리')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('머리 요약: 성공이면 구성원 줄·종류 라벨이, 실패면 다시 불러오기가 요청을 다시 보낸다', async ({
    page,
  }) => {
    await login(page, process.env.MVPH_TEACHER_EMAIL!);
    await page.goto(`/study-rooms/${ROOM}/note`);
    const state = await summaryState(page);
    if (state === 'ok') {
      const strip = page.getByTestId('office-member-strip');
      await expect(strip).toContainText('구성원');
      await expect(strip.getByTestId('member-strip-teacher')).toBeVisible();
      await expect(page.getByTestId('office-header-art')).toBeVisible();
      await expect(
        page
          .getByText(/^(교무실|스터디룸 · 1:1 수업|교무실 · 58일 프로그램)$/)
          .first()
      ).toBeVisible();
      const more = strip.getByTestId('member-strip-more');
      if (await more.count()) {
        await more.click();
        await page.waitForURL(`**/study-rooms/${ROOM}/member`);
      }
    } else {
      const requests: string[] = [];
      page.on('request', (r) => {
        if (r.url().includes('office-summary')) requests.push(r.url());
      });
      await page
        .getByTestId('office-frame')
        .getByRole('button', { name: '다시 불러오기' })
        .first()
        .click();
      await expect.poll(() => requests.length).toBeGreaterThan(0);
    }
    test
      .info()
      .annotations.push({ type: 'office-summary', description: state });
  });
});

test.describe('교무실(학생)', () => {
  test.skip(!process.env.MVPH_STUDENT_EMAIL, 'MVPH_STUDENT_EMAIL 필요');

  test('탭을 누르면 바뀌고 질문하기 버튼은 질문 쓰기 화면으로 간다', async ({
    page,
  }) => {
    await login(page, process.env.MVPH_STUDENT_EMAIL!);
    await page.goto(`/study-rooms/${ROOM}/note`);
    await expect(page.getByTestId('office-frame')).toBeVisible();
    await tab(page, '공지').click();
    await page.waitForURL(`**/study-rooms/${ROOM}/notice`);
    await expect(page.getByTestId('notice-write-open')).toHaveCount(0);
    await tab(page, '질문').click();
    await page.waitForURL(`**/study-rooms/${ROOM}/qna`);
    await page.getByRole('button', { name: '질문하기' }).click();
    await page.waitForURL(`**/study-rooms/${ROOM}/qna/new**`);
  });
});
