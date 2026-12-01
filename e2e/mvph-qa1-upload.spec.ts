import { type BrowserContext, type Page, expect, test } from '@playwright/test';

// QA1: 학생 내 노트·선생 수업노트에 올리기 경로가 있고, 실제로 올리면 화면에 보인다.
// 시안: notes.html:153(머리줄 올리기), editor.html:218(사진으로 올리기), t-lesson.html:171(판서 사진 올리기).
// 계정은 mvph-staging-smoke.env(MVPH_*)에서 온다. 값은 로그·보고에 쓰지 않는다.
const ROOM_ID = process.env.MVPH_ROOM_ID ?? '759';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEElEQVR4nGP8z8Dwn4EIAABGagH/0vY1fQAAAABJRU5ErkJggg==',
  'base64'
);

/** 로컬 주소는 R2 CORS 허용 출처가 아니라서, 같은 PUT 을 Node 쪽에서 실제로 보내고 응답에 CORS 헤더만 붙인다. */
const bridgeR2 = async (context: BrowserContext, origin: string) => {
  await context.route(/r2\.cloudflarestorage\.com/, async (route) => {
    const cors = {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'PUT,GET,HEAD',
      'access-control-allow-headers': '*',
      'access-control-expose-headers': 'ETag',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: cors });
    const res = await route.fetch();
    return route.fulfill({
      response: res,
      headers: { ...res.headers(), ...cors },
    });
  });
};

const login = async (page: Page, role: 'student' | 'teacher') => {
  const email =
    role === 'teacher'
      ? process.env.MVPH_TEACHER_EMAIL
      : process.env.MVPH_STUDENT_EMAIL;
  test.skip(!email || !process.env.MVPH_PASSWORD, 'MVPH_* 계정 환경변수 없음');
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(email!);
  await page.getByTestId('login-password-input').fill(process.env.MVPH_PASSWORD!);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 90_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

test.describe('QA1 올리기 경로 (실서버)', () => {
  test('학생: 내 노트에서 사진을 올리면 책장에 꽂히고 단원 쪽 수가 는다', async ({
    page,
    context,
    baseURL,
  }) => {
    await bridgeR2(context, new URL(baseURL!).origin);
    await login(page, 'student');
    await page.goto('/dashboard/student/unit-notes');
    const input = page.getByTestId('note-upload-input');
    await expect(input).toHaveCount(1);
    const target = page.getByTestId('note-upload-target');
    await expect(target).toBeVisible();
    const nodeId = await target.inputValue();
    // 단원 카드마다 'N쪽' 이 붙는다. 그 합이 올린 뒤 늘어야 한다.
    const totalPages = async () =>
      (await page.getByText(/^\d+쪽$/).allTextContents()).reduce(
        (sum, text) => sum + parseInt(text, 10),
        0
      );
    await expect(page.getByTestId('notes-page')).toBeVisible();
    await page.waitForTimeout(1500);
    const before = await totalPages();
    await input.setInputFiles({
      name: 'qa1-solve.png',
      mimeType: 'image/png',
      buffer: PNG,
    });
    await expect(page.getByTestId('note-upload-list')).toContainText(
      '책장에 꽂힘'
    );
    await expect
      .poll(totalPages, { timeout: 60_000 })
      .toBeGreaterThan(before);
    await page.screenshot({
      path: 'test-results-mvph-upload/student-after.png',
      fullPage: true,
    });
    console.log(`[QA1 student] nodeId=${nodeId} 쪽 ${before} -> ${await totalPages()}`);
  });

  test('학생: 노트 상세에도 올리기 버튼이 있다', async ({ page, baseURL, context }) => {
    await bridgeR2(context, new URL(baseURL!).origin);
    await login(page, 'student');
    await page.goto('/dashboard/student/unit-notes');
    const nodeId = await page.getByTestId('note-upload-target').inputValue();
    await page.goto(`/dashboard/student/unit-notes/${nodeId}`);
    await expect(page.getByTestId('note-upload-input')).toHaveCount(1);
    const images = page.getByTestId('note-viewer').locator('ol img');
    await page.waitForTimeout(1500);
    const before = await images.count();
    await page.getByTestId('note-upload-input').setInputFiles({
      name: 'qa1-detail.png',
      mimeType: 'image/png',
      buffer: PNG,
    });
    await expect(page.getByTestId('note-upload-list')).toContainText(
      '책장에 꽂힘'
    );
    await expect
      .poll(async () => images.count(), { timeout: 60_000 })
      .toBeGreaterThan(before);
    console.log(`[QA1 student detail] nodeId=${nodeId} 이미지 ${before} -> ${await images.count()}`);
  });

  test('선생: 수업노트에서 판서 사진을 올리면 새 수업 줄이 생긴다', async ({
    page,
    context,
    baseURL,
  }) => {
    await bridgeR2(context, new URL(baseURL!).origin);
    await login(page, 'teacher');
    await page.goto(`/study-rooms/${ROOM_ID}/lesson`);
    await expect(page.getByTestId('lesson-photo-input')).toHaveCount(1);
    await expect(page.getByTestId('lesson-upload-photo')).toBeVisible();
    await page.waitForTimeout(2000);
    const rows = page.getByTestId('lesson-day');
    const before = await rows.count();
    await page.getByTestId('lesson-photo-input').setInputFiles({
      name: 'qa1-board.png',
      mimeType: 'image/png',
      buffer: PNG,
    });
    await expect
      .poll(async () => rows.count(), { timeout: 60_000 })
      .toBeGreaterThan(before);
    await expect(rows.first().getByAltText('판서 사진')).toBeVisible({
      timeout: 90_000,
    });
    await page.screenshot({
      path: 'test-results-mvph-upload/teacher-after.png',
      fullPage: true,
    });
    console.log(`[QA1 teacher] room=${ROOM_ID} 수업 줄 ${before} -> ${await rows.count()}`);
  });
});
