// 튜토리얼이 켜진 채 세 폭(390·1024·1280)에서 ①개념노트 추가→저장→목록→상세→펜 수정→저장 ②1~7단계 완주 (QA B-1~B-3, 시안 _tut.js tv=b).
// 실행(QA, 배포 뒤): E2E_BASE_URL=<배포 화면 주소> MVPH_PASSWORD=<비밀번호>
//   MVPH_TUTORIAL_EMAILS=<390용,1024용,1280용 학생 이메일 3개, 튜토리얼이 처음 상태> 로 설정하고 playwright.mvph-tutorial.config.ts 로 돌린다.
// 폭마다 새 학생이 필요하다(튜토리얼은 학생당 한 번씩만 마쳐진다). 값은 파일에 적지 않는다.
import { type Locator, type Page, expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAILS = (process.env.MVPH_TUTORIAL_EMAILS ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const OUT =
  process.env.FLOW_CAPTURE_DIR ||
  path.join(process.cwd(), 'test-results-mvph-tutorial', 'png');
const WIDTHS = [390, 1024, 1280] as const;

const shot = async (page: Page, name: string) => {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
};

const login = async (page: Page, email: string) => {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 180_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const drawer = (page: Page) => page.getByTestId('tutorial-guide');
/** 서랍(아래 고정) 또는 편집 화면의 작은 표시, 둘 중 지금 떠 있는 쪽이 data-step 을 갖는다. */
const marker = (page: Page) =>
  page
    .locator('[data-testid="tutorial-guide"],[data-testid="tutorial-chip"]')
    .first();
const expectStep = async (page: Page, step: number) =>
  expect(marker(page), `튜토리얼 ${step}단계`).toHaveAttribute(
    'data-step',
    String(step),
    { timeout: 60_000 }
  );

/** 서랍이 아래 도구·저장·제출 줄과 하단 탭의 어느 버튼 가운데 점도 가리지 않는다(시안 결함을 옮기지 않는다). */
const expectNoCover = async (page: Page, label: string) => {
  const covered = await page.evaluate(() => {
    const dock = document.querySelector('[data-testid="tutorial-guide"]');
    if (!dock) return [];
    const targets = document.querySelectorAll(
      '[data-testid="edit-bottom-bar"] button, [data-testid="note-action-bar"] button, nav[data-shell-chrome] a, #submit, [data-testid="note-write-save"]'
    );
    const hit: string[] = [];
    targets.forEach((el) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const top = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2
      );
      if (top && dock.contains(top))
        hit.push(
          (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()
        );
    });
    return hit;
  });
  expect(covered, `${label}: 서랍이 가리는 버튼`).toEqual([]);
};

/**
 * 편집 화면(노트 쓰기·상세, 풀이, 백지): 펼친 서랍을 자동으로 띄우지 않고 머리줄 안의 작은 표시 하나만 둔다(QA b06295b 3번).
 * 실제 좌표(elementFromPoint)로 ①표시가 머리줄 안에 있고 ②표시 가운데 점이 표시 자신이며 ③화면의 모든 버튼·필기 영역 가운데 점을
 * 표시나 서랍이 가리지 않고 ④표시 사각형이 어떤 버튼·필기 영역 사각형과도 겹치지 않는지 본다.
 */
const expectChipOnly = async (page: Page, label: string) => {
  await expect(
    page.getByTestId('tutorial-chip'),
    `${label}: 작은 표시`
  ).toBeVisible({
    timeout: 60_000,
  });
  const result = await page.evaluate(() => {
    const chip = document.querySelector(
      '[data-testid="tutorial-chip"]'
    ) as HTMLElement;
    const problems: string[] = [];
    if (document.querySelector('[data-testid="tutorial-guide"]'))
      problems.push('펼친 서랍이 자동으로 떠 있음');
    const header = chip.closest(
      '[data-testid="edit-shell-header"], [data-testid="note-viewer"] > div'
    );
    if (!header) problems.push('표시가 머리줄 안에 없음');
    const cr = chip.getBoundingClientRect();
    const inView = (r: DOMRect) =>
      r.width > 0 &&
      r.height > 0 &&
      r.bottom > 0 &&
      r.top < innerHeight &&
      r.right > 0 &&
      r.left < innerWidth;
    const at = (x: number, y: number) => document.elementFromPoint(x, y);
    const top = at(cr.x + cr.width / 2, cr.y + cr.height / 2);
    if (!top || !chip.contains(top))
      problems.push('표시 가운데를 다른 요소가 덮음');
    const targets = document.querySelectorAll<HTMLElement>(
      'button, a[href], canvas, [data-testid="note-ink-layer"], input, textarea'
    );
    targets.forEach((el) => {
      if (el === chip || chip.contains(el) || el.contains(chip)) return;
      const r = el.getBoundingClientRect();
      if (!inView(r)) return;
      const name = (
        el.getAttribute('aria-label') ??
        el.textContent ??
        el.tagName
      )
        .trim()
        .slice(0, 20);
      const hit = at(r.x + r.width / 2, r.y + r.height / 2);
      if (hit && chip.contains(hit)) problems.push(`표시가 가림: ${name}`);
      const overlap = !(
        r.right <= cr.left ||
        r.left >= cr.right ||
        r.bottom <= cr.top ||
        r.top >= cr.bottom
      );
      if (overlap) problems.push(`표시와 겹침: ${name}`);
    });
    return problems;
  });
  expect(result, `${label}: 표시 겹침·자동 펼침`).toEqual([]);
};

const stroke = async (page: Page, target?: Locator) => {
  const canvas = target ?? page.locator('canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width * 0.3;
  const y = box.y + box.height * 0.3;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 14; i += 1)
    await page.mouse.move(x + i * 9, y + Math.sin(i / 2) * 18, { steps: 2 });
  await page.mouse.up();
};

const watch = (page: Page) => {
  const bad: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400 && !/_next|favicon|\.png|\.jpg/.test(res.url()))
      bad.push(
        `${res.status()} ${res
          .url()
          .replace(/^https?:\/\/[^/]+/, '')
          .slice(0, 100)}`
      );
  });
  return bad;
};

for (const [index, width] of WIDTHS.entries()) {
  test(`[${width}] 튜토리얼 켜진 채 노트 추가→저장→목록→상세→펜 수정→저장, 그리고 1~7단계 완주`, async ({
    browser,
  }) => {
    test.skip(
      !PASSWORD || EMAILS.length < WIDTHS.length,
      'MVPH_PASSWORD, MVPH_TUTORIAL_EMAILS(3개) 환경변수 필요'
    );
    const context = await browser.newContext({
      viewport: { width, height: width < 800 ? 844 : 900 },
    });
    const page = await context.newPage();
    const bad = watch(page);
    await login(page, EMAILS[index] as string);

    // 시작: 일곱 단계가 한 서랍에 나열되고 나중에 / 1단계 시작이 있다(시안 start).
    await page.goto('/dashboard/student', { waitUntil: 'networkidle' });
    await expect(drawer(page)).toHaveAttribute('data-fresh', 'true', {
      timeout: 90_000,
    });
    await expect(drawer(page).locator('li')).toHaveCount(7);
    await shot(page, `${width}-01-start`);
    await expectNoCover(page, '시작 화면');

    // '나중에' 는 끝내기가 아니라 접어 두기: 내 학습에 '이어서 하기' 카드가 생기고 거기서 다시 들어온다.
    await drawer(page).getByRole('button', { name: '나중에' }).click();
    // '나중에' 직후 서랍은 응답을 기다리지 않고 바로 사라진다(QA b06295b 4번).
    await expect(drawer(page)).toHaveCount(0, { timeout: 3_000 });
    const resume = page.getByTestId('tutorial-resume-card');
    await expect(resume).toBeVisible({ timeout: 30_000 });
    await shot(page, `${width}-02-resume-card`);
    await resume.getByRole('button', { name: '이어서 하기' }).click();
    await page.waitForURL(/\/unit-notes/, { timeout: 60_000 });
    await expectStep(page, 1);

    // 1단계: 개념노트 추가 → 쓰기 → 저장(쓰기 화면에서도 서랍이 도구·저장을 가리지 않는다).
    await expect(page.getByTestId('notes-below')).toBeVisible({
      timeout: 90_000,
    });
    await page.getByRole('link', { name: /개념노트 더하기$/ }).click();
    await page.waitForURL(/\/unit-notes\/\d+\/write$/, { timeout: 60_000 });
    await expectChipOnly(page, '노트 쓰기');
    await shot(page, `${width}-03-write`);
    await stroke(page);
    await page
      .getByRole('button', { name: /^(노트 저장|저장)$/ })
      .first()
      .click();
    await page.waitForURL(/\/unit-notes\/\d+\?pageId=\d+/, {
      timeout: 120_000,
    });
    const noteUrl = page.url();
    await expectChipOnly(page, '노트 상세');
    await shot(page, `${width}-04-note-view`);
    // 저장하면 곧바로 2단계다. 같은 요청으로 3단계까지 한꺼번에 가지 않는다(B-3).
    await expectStep(page, 2);

    // 목록에 새 노트 → 상세 → 펜으로 고쳐 저장.
    await page.goto('/dashboard/student/unit-notes', {
      waitUntil: 'networkidle',
    });
    await expect(page.getByTestId('notes-below')).toBeVisible({
      timeout: 90_000,
    });
    await expectNoCover(page, '내 노트 목록');
    await page.goto(noteUrl, { waitUntil: 'networkidle' });
    const bar = page.getByTestId('note-action-bar');
    await expect(bar).toBeVisible({ timeout: 90_000 });
    await expectChipOnly(page, '노트 상세 도구 막대');
    await bar.getByRole('button', { name: '펜' }).click();
    await stroke(page, page.getByTestId('note-ink-layer'));
    const saved = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        /\/pages\/\d+\/versions/.test(res.url()),
      { timeout: 60_000 }
    );
    await bar.getByRole('button', { name: '저장' }).click();
    expect((await saved).status()).toBeLessThan(300);
    await shot(page, `${width}-05-note-edited`);

    // 2단계: 읽고 확인 → 3단계(4 가 아니다).
    await page.goto('/dashboard/student', { waitUntil: 'networkidle' });
    await expectStep(page, 2);
    await drawer(page).getByRole('button', { name: '확인했어요' }).click();
    await expectStep(page, 3);
    await page.waitForTimeout(3000);
    await expectStep(page, 3);
    await shot(page, `${width}-06-step3`);

    // 3단계: 문제를 풀어 제출(제출 줄을 서랍이 가리지 않는다).
    await drawer(page).getByRole('link', { name: '문제 풀러 가기' }).click();
    await page.waitForURL(/\/review/, { timeout: 60_000 });
    await page.goto('/open-challenge/4006', { waitUntil: 'networkidle' });
    await expect(page.locator('canvas').first()).toBeVisible({
      timeout: 90_000,
    });
    await expectChipOnly(page, '풀이 화면');
    await stroke(page);
    await page.getByRole('button', { name: /제출/ }).first().click();
    await page.waitForLoadState('networkidle');
    await expectStep(page, 4);

    // 4단계: '풀이 고치러 가기' 는 있는 화면으로 간다(404 가 아니다).
    const fix = drawer(page).getByRole('link', { name: '풀이 고치러 가기' });
    await expect(fix).toHaveAttribute('href', /\/solution-notes\/\d+/);
    await fix.click();
    await page.waitForURL(/\/solution-notes\/\d+/, { timeout: 60_000 });
    await expect(page.getByText('찾는 페이지가 없어요')).toHaveCount(0);
    await expectChipOnly(page, '풀이노트 상세');
    await shot(page, `${width}-07-solution-note`);
    await stroke(page);
    await page
      .getByRole('button', { name: /저장|고치기 저장/ })
      .first()
      .click();
    await page.waitForLoadState('networkidle');
    await expectStep(page, 5);

    // 5단계: 백지에 다시 풀고 등록.
    await page.goto('/dashboard/student/review', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: /백지/ }).first().click();
    await page.waitForURL(/\/review\/blank\//, { timeout: 60_000 });
    await expectChipOnly(page, '백지 다시 풀기');
    await stroke(page);
    await page
      .getByRole('button', { name: /제출|등록/ })
      .first()
      .click();
    await page.waitForLoadState('networkidle');
    await page.goto('/dashboard/student/review', { waitUntil: 'networkidle' });
    await expectStep(page, 6);

    // 6·7단계: 읽고 확인 → 끝. 서랍이 사라지고 같은 학생이 다시 와도 뜨지 않는다.
    await drawer(page).getByRole('button', { name: '확인했어요' }).click();
    await expectStep(page, 7);
    await drawer(page).getByRole('button', { name: '확인했어요' }).click();
    await expect(drawer(page)).toHaveCount(0, { timeout: 60_000 });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(drawer(page)).toHaveCount(0);
    await shot(page, `${width}-08-done`);

    // 조건이 안 된 단계에서 화면을 옮길 때 튜토리얼 API 오류(422 등)가 남지 않는다.
    expect(
      bad.filter((line) => /tutorial/.test(line)),
      '튜토리얼 API 오류 응답'
    ).toEqual([]);
    await context.close();
  });
}
