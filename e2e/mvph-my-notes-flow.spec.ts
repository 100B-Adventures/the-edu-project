// 흐름 CN-01 → CN-03: 내 노트 목록 → 단원 노트 보기 → 핀 달기 → 핀 고치기 → 새로고침 뒤 유지,
// 그리고 선생님 핀 → 학생 노트에서 확인(두 계정 왕복). 실제 UI 를 누르고 4xx/5xx·콘솔 오류를 센다.
// 실행: MVPH_STUDENT_EMAIL, MVPH_TEACHER_EMAIL, MVPH_PASSWORD + E2E_BASE_URL(로컬 실서버)
import { type Browser, type Page, expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PASSWORD = process.env.MVPH_PASSWORD;
const CAPTURE_DIR =
  process.env.FLOW_CAPTURE_DIR ||
  path.join(process.cwd(), 'test-results', 'local-flow');
const TAG = `[QA-struct] ${Date.now()}`;

const login = async (page: Page, email: string) => {
  await page.goto('/login?email=1', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 180_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const watch = (page: Page) => {
  const bad: string[] = [];
  const consoleErrors: string[] = [];
  page.on('response', (res) => {
    const url = res.url();
    if (res.status() >= 400 && !/_next|favicon/.test(url))
      bad.push(`${res.status()} ${url.slice(0, 120)}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 160));
  });
  return { bad, consoleErrors };
};

const shot = async (page: Page, name: string) => {
  fs.mkdirSync(CAPTURE_DIR, { recursive: true });
  await page.screenshot({ path: path.join(CAPTURE_DIR, `${name}.png`) });
};

const newPage = async (browser: Browser, width: number) => {
  const context = await browser.newContext({
    viewport: { width, height: width < 800 ? 844 : 768 },
    baseURL: process.env.E2E_BASE_URL,
  });
  return { context, page: await context.newPage() };
};

test.describe.serial('mvp-h 내 노트 흐름 CN-01~03 (학생·선생님 왕복)', () => {
  test.skip(
    !PASSWORD ||
      !process.env.MVPH_STUDENT_EMAIL ||
      !process.env.MVPH_TEACHER_EMAIL,
    'MVPH_* 계정 환경변수 필요'
  );
  let noteUrl = '';
  let studentIdForTeacher = '';

  test('학생: 내 노트 카드 → 노트 보기 → 핀 달기 → 핀 고치기 → 새로고침 뒤 유지', async ({
    browser,
  }) => {
    test.setTimeout(300_000);
    const { context, page } = await newPage(browser, 390);
    const seen = watch(page);
    await login(page, process.env.MVPH_STUDENT_EMAIL as string);

    await page.goto('/dashboard/student/unit-notes', {
      waitUntil: 'networkidle',
    });
    await expect(page.getByTestId('notes-page')).toBeVisible({
      timeout: 60_000,
    });
    await shot(page, '1-notes-list');
    const card = page
      .getByTestId('notes-page')
      .getByRole('button', { name: /노트 열기$/ })
      .first();
    await expect(card, '쓴 노트가 있는 단원 카드가 없다').toBeVisible();
    await card.click();
    // 단원을 누르면 아래 패널이 열리고, 패널의 노트 링크로 노트 보기에 간다.
    await expect(page.getByTestId('notes-below')).toBeInViewport({
      timeout: 30_000,
    });
    await shot(page, '1b-below-panel');
    await page
      .getByTestId('notes-below')
      .getByRole('link', { name: /쪽/ })
      .first()
      .click({ timeout: 30_000 });
    await page.waitForURL(/\/dashboard\/student\/unit-notes\/\d+/, {
      timeout: 30_000,
    });
    noteUrl = new URL(page.url()).pathname;
    const info = await (await page.request.get('/api/v1/member/info')).json();
    studentIdForTeacher = String(info?.id ?? info?.data?.id ?? '');
    await expect(page.getByTestId('note-viewer')).toBeVisible();
    await shot(page, '2-note-view');

    await page.getByLabel('핀 내용').fill(`${TAG} 학생 핀`);
    await page.getByRole('button', { name: '핀 달기' }).click();
    const mine = page.getByText(`${TAG} 학생 핀`);
    await expect(mine).toBeVisible({ timeout: 20_000 });
    await shot(page, '3-pin-added');

    // 시안 '핀 N개 고치기': 안 고친 핀이 있으면 그 쓰기 화면으로 간다.
    const noteViewUrl = page.url();
    await page.getByRole('link', { name: /핀 \d+개 고치기/ }).click();
    await page.waitForURL(/\/unit-notes\/\d+\/write/, { timeout: 30_000 });
    await shot(page, '3b-pin-fix-write');
    await page.goto(noteViewUrl, { waitUntil: 'networkidle' });
    // 핀 고치기: 해결됨으로 바꾸면 그 핀의 버튼이 사라진다.
    const row = page.locator('li', { hasText: `${TAG} 학생 핀` });
    await row.getByRole('button', { name: '해결됨' }).click();
    await expect(row.getByRole('button', { name: '해결됨' })).toHaveCount(0, {
      timeout: 20_000,
    });
    await shot(page, '4-pin-resolved');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(`${TAG} 학생 핀`)).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page
        .locator('li', { hasText: `${TAG} 학생 핀` })
        .getByRole('button', { name: '해결됨' })
    ).toHaveCount(0);
    await shot(page, '5-after-reload');

    expect(seen.bad, `4xx/5xx: ${seen.bad.join(' | ')}`).toEqual([]);
    expect(seen.consoleErrors, `console: ${seen.consoleErrors.join(' | ')}`)
      .toEqual([]);
    await context.close();
  });

  test('선생님: 학생 노트에 핀 → 학생 노트에서 보임(두 계정 왕복)', async ({
    browser,
  }) => {
    test.setTimeout(300_000);
    expect(noteUrl, '앞 테스트가 노트 주소를 못 얻었다').toMatch(/unit-notes/);
    const nodeId = noteUrl.split('/').pop() as string;
    const { context, page } = await newPage(browser, 1024);
    const seen = watch(page);
    await login(page, process.env.MVPH_TEACHER_EMAIL as string);

    // 선생님: 학생 상세 → 최근 노트 링크(없으면 같은 주소로 직접). 같은 반 학생만 열린다.
    await page.goto(`/dashboard/teacher/students/${studentIdForTeacher}`, {
      waitUntil: 'networkidle',
    });
    const noteLink = page.locator(`a[href$="/notes/${nodeId}"]`).first();
    if (await noteLink.isVisible().catch(() => false)) await noteLink.click();
    else
      await page.goto(
        `/dashboard/teacher/students/${studentIdForTeacher}/notes/${nodeId}`,
        { waitUntil: 'networkidle' }
      );
    await page.waitForURL(/\/notes\/\d+/, { timeout: 30_000 });
    await expect(page.getByTestId('note-viewer')).toBeVisible();
    await shot(page, '6-teacher-note');

    await page.getByLabel('핀 내용').fill(`${TAG} 선생 핀`);
    await page.getByRole('button', { name: '핀 달기' }).click();
    await expect(page.getByText(`${TAG} 선생 핀`)).toBeVisible({
      timeout: 20_000,
    });
    await shot(page, '7-teacher-pin');
    const teacherNodeId = nodeId;
    expect(seen.bad, `4xx/5xx: ${seen.bad.join(' | ')}`).toEqual([]);
    expect(seen.consoleErrors, `console: ${seen.consoleErrors.join(' | ')}`)
      .toEqual([]);
    await context.close();

    // 학생이 같은 노트를 다시 열면 선생님 핀이 보인다.
    const student = await newPage(browser, 390);
    await login(student.page, process.env.MVPH_STUDENT_EMAIL as string);
    const target = teacherNodeId
      ? `/dashboard/student/unit-notes/${teacherNodeId}`
      : noteUrl;
    await student.page.goto(target, { waitUntil: 'networkidle' });
    await expect(student.page.getByText(`${TAG} 선생 핀`)).toBeVisible({
      timeout: 30_000,
    });
    await shot(student.page, '8-student-sees-teacher-pin');
    await student.page.reload({ waitUntil: 'networkidle' });
    await expect(student.page.getByText(`${TAG} 선생 핀`)).toBeVisible({
      timeout: 30_000,
    });
    await shot(student.page, '9-student-after-reload');
    // 정리: 선생 핀은 학생이 해결로 닫는다(핀은 삭제 API 가 없다).
    await student.context.close();
  });
});
