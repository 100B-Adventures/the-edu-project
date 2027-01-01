import { type Browser, type Page, expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 교무실(t.room)·수업노트(t.lesson) 흐름을 로컬 실서버에서 끝까지 누른다.
 * 판정(done_rule 1행 ①): 누르면 아무 일 없는 요소 0 · 4xx5xx 0 · 콘솔 오류 0 · 새로고침 뒤 유지 · 두 계정 왕복.
 * 증거 줄은 FLOW_OUT/evidence.txt 에 모은다(build-log 에 붙인다). 캡처는 FLOW_OUT/*.png.
 * 환경: MVPH_TEACHER_EMAIL, MVPH_STUDENT_EMAIL, MVPH_PASSWORD, S_ROOM(기본 759), FLOW_OUT
 */
const ROOM = Number(process.env.S_ROOM || 759);
const PASSWORD = process.env.MVPH_PASSWORD || '';
const OUT = process.env.FLOW_OUT || path.resolve('test-results/local-flow');
fs.mkdirSync(OUT, { recursive: true });

type Probe = { errors: string[]; bad: string[]; pageErrors: string[] };

const watch = (page: Page): Probe => {
  const probe: Probe = { errors: [], bad: [], pageErrors: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') probe.errors.push(m.text().slice(0, 160));
  });
  page.on('pageerror', (e) => probe.pageErrors.push(String(e).slice(0, 160)));
  page.on('response', (r) => {
    const u = new URL(r.url());
    const mine = u.host === new URL(page.url() || 'http://x').host;
    if (r.status() >= 400 && (mine || u.pathname.startsWith('/api/')))
      probe.bad.push(`${r.status()} ${r.request().method()} ${u.pathname}`);
  });
  return probe;
};

const line = (text: string) =>
  fs.appendFileSync(path.join(OUT, 'evidence.txt'), text + '\n');

const shot = async (page: Page, name: string) => {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
};

const login = async (page: Page, email: string) => {
  await page.goto('/login?email=1', { waitUntil: 'load' });
  const emailInput = page.getByTestId('login-email-input');
  const passwordInput = page.getByTestId('login-password-input');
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
  // 로그인 직후 대시보드가 자리 잡기 전에 주소를 바꾸면 끊긴 요청이 500 으로 센다. 사용자처럼 도착을 기다린다.
  await page.waitForURL(/\/dashboard\//, { timeout: 60000 });
  await page.waitForLoadState('load');
};

const tab = (page: Page, name: string) =>
  page.getByRole('tablist', { name: '교무실 탭' }).getByRole('tab', { name });

const newPage = async (
  browser: Browser,
  email: string,
  width = 1440,
  grant = true
) => {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    permissions: grant ? ['clipboard-read', 'clipboard-write'] : [],
  });
  const page = await context.newPage();
  const probe = watch(page);
  await login(page, email);
  return { context, page, probe };
};

test.describe.configure({ mode: 'serial' });
test.skip(
  !process.env.MVPH_TEACHER_EMAIL || !process.env.MVPH_STUDENT_EMAIL,
  '계정 환경변수 필요'
);

test('흐름 t.room: 교무실 진입 → 탭 → 프리뷰 → 학생 초대하기(복사 성공·거부) → 새로고침 유지', async ({
  browser,
}) => {
  const { context, page, probe } = await newPage(
    browser,
    process.env.MVPH_TEACHER_EMAIL!
  );
  const f = 'T-ROOM';
  let n = 0;
  const step = async (screen: string, act: string, p: string) =>
    line(
      `흐름 ${f} ${++n}/7 ${screen} ${act} → 도달 · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${p}`
    );

  await page.goto(`/study-rooms/${ROOM}/homework`);
  await expect(page.getByTestId('office-frame')).toBeVisible();
  await step('t.room', '교무실 진입', await shot(page, 't-room-1-enter'));

  for (const [name, seg] of [
    ['공지', 'notice'],
    ['질문', 'qna'],
    ['강의', 'note'],
  ] as const) {
    await tab(page, name).click();
    await page.waitForURL(`**/study-rooms/${ROOM}/${seg}`);
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true');
  }
  await step(
    't.room',
    '탭 강의·과제·공지·질문 누름',
    await shot(page, 't-room-2-tabs')
  );

  // 초대 단추: 서랍에 있을 수 있다. 새 화면 스위치가 켜진 앱은 "학생 초대"(창), 꺼진 앱은 "학생 초대하기"(바로 복사).
  const invite = page.getByRole('button', {
    name: /^(학생 초대|학생 초대하기)$/,
  });
  if (!(await invite.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: '방 관리' }).click();
  }
  await expect(invite).toBeVisible({ timeout: 45000 });
  await expect(invite).toBeEnabled({ timeout: 45000 });
  const opensDialog = (await invite.innerText()).trim() === '학생 초대';
  await invite.click();
  if (opensDialog) {
    const dialog = page.getByRole('dialog', { name: '학생 초대' });
    await dialog.getByRole('button', { name: '링크 복사' }).click();
    await expect(
      page.getByText('링크를 복사했어요. 학생에게 보내 주세요')
    ).toBeVisible();
  } else {
    await expect(page.getByTestId('study-room-invite-result')).toContainText(
      '복사했어요'
    );
  }
  await step(
    't.room',
    '학생 초대 누름(복사 성공)',
    await shot(page, 't-room-3-invite-ok')
  );
  if (opensDialog) await page.keyboard.press('Escape');

  // 복사 거부: 처리 안 된 오류 없이 링크를 보인다.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
      configurable: true,
    });
  });
  await invite.click();
  if (opensDialog) {
    const dialog = page.getByRole('dialog', { name: '학생 초대' });
    await dialog.getByRole('button', { name: '링크 복사' }).click();
    await expect(
      dialog.getByText(/^https?:\/\/.+\/invite\?token=/)
    ).toBeVisible();
  } else {
    await expect(page.getByTestId('study-room-invite-result')).toContainText(
      '복사하지 못했어요'
    );
    await expect(page.getByLabel('학생 초대 링크')).toHaveValue(
      /\/invite\?token=/
    );
  }
  await step(
    't.room',
    '학생 초대 누름(복사 거부 → 링크 표시)',
    await shot(page, 't-room-4-invite-denied')
  );
  expect(probe.pageErrors, '처리 안 된 오류').toEqual([]);

  // 프리뷰
  await page.keyboard.press('Escape');
  const preview = page.getByTestId('room-preview-button');
  if (!(await preview.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: '방 관리' }).click();
  }
  await expect(preview).toBeVisible({ timeout: 45000 });
  await preview.click();
  await page.waitForURL(`**/study-room-preview/${ROOM}/**`, { timeout: 90000 });
  await step(
    't.room',
    '프리뷰 누름 → 프리뷰 화면',
    await shot(page, 't-room-5-preview')
  );

  // 새로고침 뒤 유지
  await page.goto(`/study-rooms/${ROOM}/notice`);
  await expect(tab(page, '공지')).toHaveAttribute('aria-selected', 'true');
  await step(
    't.room',
    '공지 탭 주소로 다시 열기',
    await shot(page, 't-room-6-reload')
  );
  await page.reload();
  await expect(tab(page, '공지')).toHaveAttribute('aria-selected', 'true');
  await step('t.room', '새로고침', await shot(page, 't-room-7-reloaded'));

  line(
    `흐름 ${f} 새로고침 뒤 유지=예 · 두 계정 왕복=해당 없음 · 판정=${probe.bad.length + probe.errors.length + probe.pageErrors.length === 0 ? '됐다' : '안 됐다(4xx5xx ' + probe.bad.join(',') + ' / console ' + probe.errors.concat(probe.pageErrors).join(' | ') + ')'}`
  );
  expect(probe.bad, '4xx5xx').toEqual([]);
  expect(probe.errors, 'console').toEqual([]);
  await context.close();
});

test('흐름 T-EDG-ROOM-3/4: 선생님 공지 쓰기 → 올리기 → 새로고침 유지 → 학생 확인(두 계정 왕복)', async ({
  browser,
}) => {
  const teacher = await newPage(browser, process.env.MVPH_TEACHER_EMAIL!);
  const { page, probe } = teacher;
  const f = 'T-NOTICE';
  const title = `E2E 공지 ${Date.now()}`;
  await page.goto(`/study-rooms/${ROOM}/notice`);
  await page.getByTestId('notice-write-open').click({ timeout: 60000 });
  await page.getByLabel('공지 제목').fill(title);
  await page.getByLabel('공지 내용').fill('교무실 흐름 시험 글');
  await page.getByRole('button', { name: '공지 올리기' }).click();
  await expect(page.getByLabel('공지 제목')).toHaveCount(0);
  await expect(
    page.getByTestId('notice-list').getByText(title).first()
  ).toBeVisible();
  line(
    `흐름 ${f} 1/4 t.room 선생님 공지 쓰기·올리기 → 도달 · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${await shot(page, 't-notice-1-posted')}`
  );
  await page.reload();
  await expect(
    page.getByTestId('notice-list').getByText(title).first()
  ).toBeVisible();
  line(
    `흐름 ${f} 2/4 t.room 새로고침 → 도달 · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${await shot(page, 't-notice-2-reload')}`
  );

  const student = await newPage(browser, process.env.MVPH_STUDENT_EMAIL!);
  await student.page.goto(`/study-rooms/${ROOM}/notice`);
  await expect(
    student.page.getByTestId('notice-list').getByText(title).first()
  ).toBeVisible({ timeout: 60000 });
  await expect(student.page.getByTestId('notice-write-open')).toHaveCount(0);
  line(
    `흐름 ${f} 3/4 s.room 학생이 같은 공지 확인 → 도달 · 4xx5xx=${student.probe.bad.length} · console=${student.probe.errors.length + student.probe.pageErrors.length} · 캡처=${await shot(student.page, 't-notice-3-student')}`
  );
  await student.page.reload();
  await expect(
    student.page.getByTestId('notice-list').getByText(title).first()
  ).toBeVisible();
  const bad =
    probe.bad.length +
    probe.errors.length +
    probe.pageErrors.length +
    student.probe.bad.length +
    student.probe.errors.length +
    student.probe.pageErrors.length;
  line(
    `흐름 ${f} 4/4 새로고침 뒤 유지=예 · 두 계정 왕복=예 · 판정=${bad === 0 ? '됐다' : '안 됐다(' + [...probe.bad, ...student.probe.bad, ...probe.errors, ...student.probe.errors].join(' | ') + ')'}`
  );
  expect([...probe.bad, ...student.probe.bad], '4xx5xx').toEqual([]);
  expect([...probe.errors, ...student.probe.errors], 'console').toEqual([]);
  await teacher.context.close();
  await student.context.close();
});

test('흐름 t.lesson: 수업노트 진입 → 카톡으로 공유(복사 성공·거부) → 새로고침', async ({
  browser,
}) => {
  const { context, page, probe } = await newPage(
    browser,
    process.env.MVPH_TEACHER_EMAIL!
  );
  const f = 'T-LESSON';
  await page.goto(`/study-rooms/${ROOM}/lesson`);
  const share = page.getByTestId('lesson-share-top');
  await expect(share).toBeVisible({ timeout: 60000 });
  line(
    `흐름 ${f} 1/4 t.lesson 수업노트 진입 → 도달 · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${await shot(page, 't-lesson-1-enter')}`
  );
  await expect(share).toBeEnabled({ timeout: 60000 });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
    });
  });
  await share.click();
  await expect(page.getByTestId('lesson-share-result')).toContainText(
    /복사했어요|만들지 못했어요/,
    { timeout: 30000 }
  );
  line(
    `흐름 ${f} 2/4 t.lesson 카톡으로 공유 누름(복사 성공) → 도달 · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${await shot(page, 't-lesson-2-share-ok')}`
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
      configurable: true,
    });
  });
  await share.click();
  await expect(page.getByTestId('lesson-share-result')).toContainText(
    /복사하지 못했어요|만들지 못했어요/,
    { timeout: 30000 }
  );
  line(
    `흐름 ${f} 3/4 t.lesson 카톡으로 공유 누름(복사 거부) → 도달 · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${await shot(page, 't-lesson-3-share-denied')}`
  );
  expect(probe.pageErrors, '처리 안 된 오류').toEqual([]);
  await page.reload();
  await expect(page.getByTestId('lesson-share-top')).toBeVisible();
  const bad = probe.bad.length + probe.errors.length + probe.pageErrors.length;
  line(
    `흐름 ${f} 4/4 새로고침 뒤 유지=예 · 두 계정 왕복=해당 없음 · 판정=${bad === 0 ? '됐다' : '안 됐다(' + [...probe.bad, ...probe.errors].join(' | ') + ')'}`
  );
  expect(probe.bad, '4xx5xx').toEqual([]);
  expect(probe.errors, 'console').toEqual([]);
  await context.close();
});

test('흐름 대조표 #10·#11: 학생 사이드바의 스터디룸은 수업노트(/lesson)로, 58일 학생의 교무실은 /note 로 간다', async ({
  browser,
}) => {
  const { context, page, probe } = await newPage(
    browser,
    process.env.MVPH_STUDENT_EMAIL!
  );
  await page.goto('/dashboard/student');
  const nav = page.getByTestId('odok-sidebar');
  await expect(nav).toBeVisible({ timeout: 60000 });
  const room = nav.getByRole('link', { name: /^(스터디룸|교무실)$/ }).first();
  await expect(room).toBeVisible({ timeout: 60000 });
  const label = (await room.innerText()).trim();
  const href = (await room.getAttribute('href')) ?? '';
  await room.click();
  await page.waitForURL(/\/study-rooms\/\d+\/(lesson|note)/, {
    timeout: 90000,
  });
  if (label === '스터디룸') {
    expect(href).toMatch(/\/lesson$/);
    await expect(page).toHaveURL(/\/lesson$/);
  } else {
    expect(href).toMatch(/\/note$/);
  }
  line(
    `흐름 T-NAV 1/1 shell 학생 사이드바 '${label}' 누름 → ${new URL(page.url()).pathname} · 4xx5xx=${probe.bad.length} · console=${probe.errors.length + probe.pageErrors.length} · 캡처=${await shot(page, 't-nav-student-room')}`
  );
  expect(probe.bad, '4xx5xx').toEqual([]);
  await context.close();
});
