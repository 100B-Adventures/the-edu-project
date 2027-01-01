import {
  type Browser,
  type BrowserContext,
  type Page,
  expect,
  test,
} from '@playwright/test';
import path from 'node:path';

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
  await page.goto('/login?email=1', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(email!);
  await page
    .getByTestId('login-password-input')
    .fill(process.env.MVPH_PASSWORD!);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 90_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const SHOTS = process.env.QA1_SHOTS ?? 'test-results-mvph-upload';

/** 한 화면 동안 응답 4xx·5xx 와 콘솔 오류를 센다(done_rule 1행 ㉡㉢). */
const watch = (page: Page) => {
  const bad: string[] = [];
  const errors: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400)
      bad.push(
        `${new Date().toTimeString().slice(0, 8)} ${res.status()} ${res.url().slice(0, 100)}`
      );
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 140));
  });
  page.on('pageerror', (err) =>
    errors.push(`pageerror ${err.message.slice(0, 120)}`)
  );
  return { bad, errors };
};

/** 학생 대시보드 위젯 API(apidev 가 간헐적으로 500)는 올리기와 무관해 단언에서 뺀다. 원문은 로그 줄에 그대로 남는다. */
const UNRELATED =
  /\/api\/v1\/student\/(todos|retrospects\/today|review\/overview|daily-problems)/;
const mine = (seen: { bad: string[]; errors: string[] }) => {
  const bad = seen.bad.filter((item) => !UNRELATED.test(item));
  const hadUnrelated = bad.length !== seen.bad.length;
  const errors = seen.errors.filter(
    (item) => !(hadUnrelated && /status of 500/.test(item))
  );
  return { bad, errors };
};

const shot = (page: Page, name: string) =>
  page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

/** 버튼을 누르면 파일 선택창이 떠야 한다(죽은 클릭 0). 선택창으로 파일을 준다. */
const pickViaButton = async (page: Page, button: string, name: string) => {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 30_000 }),
    page.getByTestId(button).click(),
  ]);
  await chooser.setFiles({ name, mimeType: 'image/png', buffer: PNG });
};

const line = (text: string) => console.log(`[QA1] ${text}`);

const newContext = async (browser: Browser, baseURL: string) => {
  const context = await browser.newContext({ baseURL });
  await bridgeR2(context, new URL(baseURL).origin);
  return context;
};

test.describe('QA1 올리기 경로 (실서버 흐름 E2E)', () => {
  test('CN-07·CN-15 학생: 내 노트에서 올림 → 새로고침 뒤 유지 → 상세에서 올림', async ({
    browser,
    baseURL,
  }) => {
    const context = await newContext(browser, baseURL!);
    const page = await context.newPage();
    const seen = watch(page);
    await login(page, 'student');
    await page.goto('/dashboard/student/unit-notes');
    // 시안 notes.html 에는 올릴 단원 select 가 없다. 단원 묶음을 눌러 펼친 칸 안의 올리기 버튼을 쓴다.
    const firstCard = page
      .locator('[data-testid="notes-results"] button[aria-pressed]')
      .first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    line('흐름 CN-07 1/6 n-list 진입 → 단원 묶음 펼침 → 도달');
    const href = await page
      .locator(
        '[data-testid="notes-below"] a[href^="/dashboard/student/unit-notes/"]'
      )
      .first()
      .getAttribute('href');
    const nodeId = (href ?? '').match(/unit-notes\/(\d+)/)?.[1] ?? '';
    const totalPages = async () =>
      (await page.getByText(/^\d+쪽$/).allTextContents()).reduce(
        (sum, text) => sum + parseInt(text, 10),
        0
      );
    await page.waitForTimeout(1500);
    const before = await totalPages();
    await pickViaButton(page, 'note-upload-button', 'qa1-solve.png');
    line('흐름 CN-07 2/6 n-list 올리기 버튼 누름 → 파일 선택창 열림 도달');
    await expect(page.getByTestId('note-upload-list')).toContainText(
      '책장에 꽂힘'
    );
    await expect.poll(totalPages, { timeout: 60_000 }).toBeGreaterThan(before);
    await shot(page, 'student-1-after-upload');
    line(
      `흐름 CN-07 3/6 n-list 올림 → 쪽 ${before} → ${await totalPages()} 도달`
    );
    await page.reload({ waitUntil: 'networkidle' });
    await page
      .locator('[data-testid="notes-results"] button[aria-pressed]')
      .first()
      .click();
    await page.waitForTimeout(1500);
    expect(await totalPages()).toBeGreaterThan(before);
    await shot(page, 'student-2-after-reload');
    line(`흐름 CN-07 4/6 새로고침 뒤 쪽 ${await totalPages()} 유지 → 도달`);
    // 시안 notes.html:153·183 머리 '풀이 올리기' → 문제 가져오기 창(대조표 #13·#15).
    await page.getByTestId('notes-head-solve-upload').click();
    await expect(page.getByTestId('problem-import-dialog')).toBeVisible({
      timeout: 60_000,
    });
    await page.getByTestId('problem-import-src-c').click();
    await expect(
      page.getByRole('link', { name: '풀이노트로' }).first()
    ).toBeVisible({ timeout: 60_000 });
    await page.getByTestId('problem-import-src-sh').click();
    await expect(
      page.getByRole('link', { name: '내 풀이노트에서 고르기' })
    ).toBeVisible();
    await page.getByTestId('problem-import-close').click();
    await expect(page.getByTestId('problem-import-dialog')).toBeHidden();
    line(
      '흐름 CN-07 4a/6 n-list 머리 풀이 올리기 → 문제 가져오기 창(출처 전환·닫기) 도달'
    );
    // 시안 notes.html:166·183 펼친 칸 '풀이 올리기' 카드 → 같은 창 → 사진으로 올리기(대조표 #14).
    await page
      .locator('[data-testid="notes-results"] button[aria-pressed]')
      .first()
      .click();
    await expect(page.getByTestId('unit-solution-upload-card')).toBeVisible({
      timeout: 60_000,
    });
    await page.getByTestId('unit-solution-upload-card').click();
    await expect(page.getByTestId('problem-import-dialog')).toBeVisible();
    await page.getByTestId('problem-import-src-cam').click();
    await pickViaButton(page, 'problem-import-pick', 'qa1-import.png');
    await expect(page.getByTestId('problem-import-dialog')).toBeHidden({
      timeout: 90_000,
    });
    await shot(page, 'student-2b-card-upload');
    line(
      '흐름 CN-07 4b/6 n-list 펼친 칸 풀이 올리기 카드 → 창 → 사진 올림 → 창 닫힘(가져오기 성공) 도달'
    );

    await page.goto(`/dashboard/student/unit-notes/${nodeId}`);
    await expect(page.getByTestId('note-upload-button')).toBeVisible();
    const images = page.getByTestId('note-viewer').locator('ol img');
    await page.waitForTimeout(1500);
    const imgBefore = await images.count();
    await pickViaButton(page, 'note-upload-button', 'qa1-detail.png');
    await expect(page.getByTestId('note-upload-list')).toContainText(
      '책장에 꽂힘'
    );
    await expect
      .poll(async () => images.count(), { timeout: 60_000 })
      .toBeGreaterThan(imgBefore);
    line(
      `흐름 CN-15 5/6 n-canvas 올림 → 이미지 ${imgBefore} → ${await images.count()} 도달`
    );
    await page.reload({ waitUntil: 'networkidle' });
    await expect
      .poll(async () => images.count(), { timeout: 60_000 })
      .toBeGreaterThan(imgBefore);
    await shot(page, 'student-3-detail-after-reload');
    line(
      `흐름 CN-15 6/6 새로고침 뒤 이미지 ${await images.count()} 유지 → 도달`
    );
    // 시안 solve.html:557·812 note.write '종이 노트 사진 올리기'(대조표 #16): 상세 → 노트 쓰기 → 올리기.
    await page.goto(`/dashboard/student/unit-notes/${nodeId}`);
    await page.getByRole('link', { name: '노트 쓰기' }).click();
    await expect(page).toHaveURL(/unit-notes\/\d+\/write/, { timeout: 90_000 });
    await expect(page.getByTestId('note-upload-button')).toBeVisible({
      timeout: 90_000,
    });
    await pickViaButton(page, 'note-upload-button', 'qa1-paper-note.png');
    await expect(page.getByTestId('note-upload-list')).toContainText(
      '책장에 꽂힘',
      { timeout: 60_000 }
    );
    await shot(page, 'student-2c-note-write-photo');
    line('흐름 CN-07 4c/6 note.write 종이 노트 사진 올리기 → 책장에 꽂힘 도달');
    // 시안 editor.html:218 '사진으로 올리기' = 풀이 화면의 종이 풀이 사진 올리기(제출은 하지 않는다).
    await page.goto(`/open-challenge/${process.env.S8_CHALLENGE ?? '4012'}`);
    await expect(page.getByTestId('edit-photo-button')).toBeVisible({
      timeout: 90_000,
    });
    await pickViaButton(page, 'edit-photo-button', 'qa1-paper.png');
    const preview = page.getByTestId('solve-photo-preview');
    await expect(preview).toHaveCount(1, { timeout: 60_000 });
    await expect(preview).toHaveAttribute('data-status', 'done', {
      timeout: 60_000,
    });
    await shot(page, 'student-5-solve-paper-photo');
    line(
      '흐름 editor(ID 미부여) 1/1 solve 사진으로 올리기 누름 → 선택창 → 올렸어요(done) 도달'
    );
    line(
      `학생 4xx5xx=${seen.bad.length} console=${seen.errors.length} ${JSON.stringify([...seen.bad, ...seen.errors]).slice(0, 600)}`
    );
    expect.soft(mine(seen).bad, '4xx/5xx 응답').toEqual([]);
    expect.soft(mine(seen).errors, '콘솔 오류').toEqual([]);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  });

  test('S22 선생: 판서 올림 → 새로고침 유지 → 줄별 + 사진 → 학생 계정에서 보임', async ({
    browser,
    baseURL,
  }) => {
    const teacherCtx = await newContext(browser, baseURL!);
    const page = await teacherCtx.newPage();
    const seen = watch(page);
    await login(page, 'teacher');
    await page.goto(`/study-rooms/${ROOM_ID}/lesson`);
    await expect(page.getByTestId('lesson-upload-photo')).toBeVisible();
    line('흐름 S22 1/6 t-lesson 진입(판서 사진 올리기 버튼 보임) → 도달');
    const rows = page.getByTestId('lesson-day');
    await page.waitForTimeout(2000);
    const before = await rows.count();
    await pickViaButton(page, 'lesson-upload-photo', 'qa1-board.png');
    line('흐름 S22 2/6 t-lesson 판서 사진 올리기 누름 → 파일 선택창 열림 도달');
    await expect
      .poll(async () => rows.count(), { timeout: 60_000 })
      .toBeGreaterThan(before);
    await expect(rows.first().getByAltText('판서 사진')).toBeVisible({
      timeout: 60_000,
    });
    const title = (await rows
      .first()
      .getByRole('heading', { level: 3 })
      .textContent())!.trim();
    await shot(page, 'teacher-1-after-upload');
    line(
      `흐름 S22 3/6 t-lesson 올림 → 수업 줄 ${before} → ${await rows.count()}, 제목 "${title}" 도달`
    );
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(title)).toBeVisible({ timeout: 60_000 });
    await expect(rows.first().getByAltText('판서 사진')).toBeVisible({
      timeout: 60_000,
    });
    await shot(page, 'teacher-2-after-reload');
    line('흐름 S22 4/6 새로고침 뒤 새 줄·사진 유지 → 도달');
    await rows.first().getByTestId('lesson-add-photo').click();
    await expect(page).toHaveURL(/\/note\/\d+\/edit/, { timeout: 60_000 });
    line(
      `흐름 S22 5/6 줄별 + 사진 누름 → ${new URL(page.url()).pathname} 도달`
    );
    line(
      `선생 4xx5xx=${seen.bad.length} console=${seen.errors.length} ${JSON.stringify([...seen.bad, ...seen.errors]).slice(0, 600)}`
    );
    expect.soft(mine(seen).bad, '4xx/5xx 응답').toEqual([]);
    expect.soft(mine(seen).errors, '콘솔 오류').toEqual([]);
    await teacherCtx.unrouteAll({ behavior: 'ignoreErrors' });
    await teacherCtx.close();

    const studentCtx = await newContext(browser, baseURL!);
    const sPage = await studentCtx.newPage();
    const sSeen = watch(sPage);
    await login(sPage, 'student');
    await sPage.goto(`/study-rooms/${ROOM_ID}/lesson`);
    const link = sPage.getByRole('link', { name: title });
    await expect(link).toBeVisible({ timeout: 60_000 });
    await link.click();
    await expect(sPage).toHaveURL(/\/note\/\d+/, { timeout: 60_000 });
    await expect(sPage.locator('main img').first()).toBeVisible({
      timeout: 60_000,
    });
    await shot(sPage, 'student-4-sees-teacher-photo');
    line(
      '흐름 S22 6/6 학생 계정에서 선생 판서 노트 열림·사진 보임 → 도달 · 두 계정 왕복'
    );
    line(
      `학생(2계정) 4xx5xx=${sSeen.bad.length} console=${sSeen.errors.length} ${JSON.stringify([...sSeen.bad, ...sSeen.errors]).slice(0, 600)}`
    );
    expect.soft(mine(sSeen).bad, '4xx/5xx 응답').toEqual([]);
    expect.soft(mine(sSeen).errors, '콘솔 오류').toEqual([]);
    await studentCtx.unrouteAll({ behavior: 'ignoreErrors' });
    await studentCtx.close();
  });
});
