import { type Page, expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

/**
 * 대조표 #17~#22 연결 확인(로컬 실서버 + 개발 DB, 헤드리스 실제 조작).
 * #17 N회독 '58일 프로그램 필수' → 풀이 · #18 개념노트 창 항목 → 창 안 상세·'‹ 목록'
 * #19 노트 보기 '이 개념으로 풀기' → 풀이 · #22 진행 날 카드 할 일 → 풀이.
 * #20·#21(완료 창 '다음: 유형 연습'·'이어서 풀기')은 날 노트를 제출해야 열려 단위 시험으로 본다.
 * 계정이 없거나 그 계정에 화면을 채울 자료가 없으면 해당 없음으로 적고 통과시키지 않고 건너뛴다.
 * 환경: MVPH_STUDENT_EMAIL, MVPH_PASSWORD, E2E_BASE_URL. 선택: FLOW_CAPTURE_DIR.
 */
const email = process.env.MVPH_STUDENT_EMAIL;
const password = process.env.MVPH_PASSWORD;
const captureDir = process.env.FLOW_CAPTURE_DIR;

// E2E_CROSS_ORIGIN_LOCAL=1 이면 브라우저 CORS 검사만 끄고 저장소 요청은 실제 dev 저장소로 나간다.
if (process.env.E2E_CROSS_ORIGIN_LOCAL === '1') {
  test.use({ launchOptions: { args: ['--disable-web-security'] } });
}
test.skip(!email || !password, 'MVPH 스테이징 학생 계정 환경변수가 없다');

type Probe = { bad: string[]; consoleErrors: string[] };

const watch = (page: Page): Probe => {
  const probe: Probe = { bad: [], consoleErrors: [] };
  page.on('response', (res) => {
    const url = new URL(res.url());
    if (res.status() >= 400 && url.pathname.startsWith('/api/')) {
      probe.bad.push(
        `${res.status()} ${res.request().method()} ${url.pathname}`
      );
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error')
      probe.consoleErrors.push(msg.text().slice(0, 160));
  });
  page.on('pageerror', (error) =>
    probe.consoleErrors.push(error.message.slice(0, 160))
  );
  return probe;
};

/**
 * 로컬 주소(127.0.0.1)는 개발 저장소(R2) 의 CORS 허용 목록에 없다. 풀이 사진 올리기(PUT)와 노트 그림 읽기(GET)가
 * 브라우저 CORS 로 막혀 "손풀이를 올리지 못했어요" 와 콘솔 오류가 나므로, 저장소 호출만 로컬에서 대신 받는다(제품 코드는 그대로).
 * 기존 e2e/open-challenge.spec.ts 의 E2E_LOCAL_UPLOAD_STUB 와 같은 기법이다.
 */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);
const stubStorage = async (page: Page) => {
  if (process.env.E2E_LOCAL_UPLOAD_STUB !== '1') return;
  await page.route(/r2\.cloudflarestorage\.com/, async (route) => {
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,PUT,OPTIONS',
    };
    const method = route.request().method();
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
    } else if (method === 'PUT') {
      await route.fulfill({ status: 200, headers, body: '' });
    } else {
      await route.fulfill({
        status: 200,
        headers: { ...headers, 'content-type': 'image/png' },
        body: PNG_1X1,
      });
    }
  });
};

const login = async (page: Page) => {
  await page.goto('/login?email=1');
  await page.getByTestId('login-email-input').fill(email ?? '');
  await page.getByTestId('login-password-input').fill(password ?? '');
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 120_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const getJson = <T>(page: Page, url: string) =>
  page.evaluate(async (target) => {
    const res = await fetch(target);
    return res.ok ? ((await res.json()) as T) : null;
  }, url);

let step = 0;
const log = async (
  page: Page,
  probe: Probe,
  flow: string,
  screen: string,
  action: string,
  outcome = '도달'
) => {
  step += 1;
  let shot = '-';
  if (captureDir) {
    mkdirSync(captureDir, { recursive: true });
    shot = path.join(
      captureDir,
      `gap-${String(step).padStart(2, '0')}-${flow}.png`
    );
    await page.screenshot({ path: shot });
  }
  process.stdout.write(
    `흐름 ${flow} ${step} ${screen} ${action} → ${outcome} · 4xx5xx=${probe.bad.length} · console=${probe.consoleErrors.length} · 캡처=${shot}\n`
  );
};

type DayRow = {
  dayNo: number;
  assignments: Array<{ type: string; challengeId: number | null }>;
};
const unwrap = <T>(body: unknown): T | null => {
  const data = (body as { data?: T } | null)?.data;
  return data ?? (body as T | null);
};

test.describe('대조표 #17~#22 풀이로 가는 길(실서버)', () => {
  test.setTimeout(420_000);

  test('#22 진행 날 카드 할 일(문제) → 풀이 화면, #17 N회독 필수 칸 → 풀이 화면', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    const probe = watch(page);
    await stubStorage(page);
    await login(page);
    const programRaw = await getJson<unknown>(page, '/api/v1/student/program');
    const daysRaw = await getJson<unknown>(
      page,
      '/api/v1/student/program/days'
    );
    const program = unwrap<{ currentDay: number }>(programRaw);
    const days = unwrap<DayRow[]>(daysRaw) ?? [];
    const today = days.find((day) => day.dayNo === program?.currentDay);
    const challenge = today?.assignments.find(
      (item) => item.type === 'CHALLENGE' && item.challengeId !== null
    );
    test.skip(!challenge, '오늘 일차에 문제 과제가 없어 해당 없음');

    await page.goto('/dashboard/student/program');
    const card = page.getByTestId('p58-assignment-challenge').first();
    await expect(card).toBeVisible({ timeout: 120_000 });
    await log(page, probe, 'gap22', 'p58.plan', '날 카드 할 일 보임');
    await card.click();
    await page.waitForURL(
      new RegExp(`/open-challenge/${challenge?.challengeId}`),
      {
        timeout: 120_000,
      }
    );
    await log(
      page,
      probe,
      'gap22',
      'day.solve',
      '할 일 3(문제) 누름 → 풀이 화면'
    );

    await page.goto('/dashboard/student/review');
    const required = page.getByTestId('review-program-required');
    await expect(required).toBeVisible({ timeout: 120_000 });
    await log(page, probe, 'gap17', 'day.review', '58일 프로그램 필수 칸 보임');
    await required.getByRole('link').first().click();
    await page.waitForURL(/\/open-challenge\/\d+/, { timeout: 120_000 });
    await log(page, probe, 'gap17', 'day.solve', '필수 문제 누름 → 풀이 화면');
    expect(probe.bad, '응답 4xx·5xx').toEqual([]);
    expect(probe.consoleErrors, '콘솔 오류').toEqual([]);
  });

  test('#18 개념노트 창 항목 → 창 안 상세 → ‹ 목록', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    const probe = watch(page);
    await stubStorage(page);
    await login(page);
    await page.goto('/dashboard/student/solution-notes/11');
    await page.waitForLoadState('networkidle');
    await page.getByTestId('edit-rail-concept-note').click();
    const panel = page
      .getByTestId('docked-concept-note')
      .or(page.getByTestId('floating-concept-note'));
    await expect(panel).toBeVisible({ timeout: 60_000 });
    await panel.getByRole('tab', { name: '최근' }).click();
    const item = panel.locator('[data-testid^="concept-note-item-"]').first();
    const found = await item
      .waitFor({ state: 'visible', timeout: 30_000 })
      .then(() => true)
      .catch(() => false);
    test.skip(!found, '이 계정에 개념노트가 없어 해당 없음');
    await log(page, probe, 'gap18', 'day.solnote', '개념노트 창 목록');
    await item.click();
    await expect(panel.getByTestId('concept-note-detail')).toBeVisible();
    await log(page, probe, 'gap18', 'day.solnote', '항목 누름 → 창 안 상세');
    await panel.getByTestId('concept-note-back').click();
    await expect(panel.getByRole('tab', { name: '최근' })).toBeVisible();
    await log(page, probe, 'gap18', 'day.solnote', "'‹ 목록' → 목록");
    expect(probe.bad, '응답 4xx·5xx').toEqual([]);
    expect(probe.consoleErrors, '콘솔 오류').toEqual([]);
  });

  test("#19 노트 보기 '이 개념으로 풀기' → 풀이 화면", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    const probe = watch(page);
    await stubStorage(page);
    await login(page);
    await page.goto('/dashboard/student/unit-notes');
    await page.waitForLoadState('networkidle');
    const links = page.locator('a[href^="/dashboard/student/unit-notes/"]');
    const count = await links.count();
    test.skip(count === 0, '이 계정에 단원 노트가 없어 해당 없음');
    let opened = false;
    for (let i = 0; i < Math.min(count, 6) && !opened; i += 1) {
      await page.goto('/dashboard/student/unit-notes');
      await links.nth(i).click();
      await page.waitForLoadState('networkidle');
      opened = (await page.getByTestId('note-solve-concept').count()) > 0;
    }
    test.skip(!opened, '노트 보기에 도달하지 못해 해당 없음');
    const button = page.getByTestId('note-solve-concept');
    await log(page, probe, 'gap19', 'note.view', "'이 개념으로 풀기' 보임");
    const enabled = await button.isEnabled();
    test.skip(
      !enabled,
      '이 개념으로 풀 문제가 없어 버튼이 꺼져 있음(해당 없음)'
    );
    await button.click();
    await page.waitForURL(/\/dashboard\/student\/wrong-answers\/\d+/, {
      timeout: 120_000,
    });
    await log(
      page,
      probe,
      'gap19',
      'day.solve',
      "'이 개념으로 풀기' 누름 → 풀이 화면"
    );
    expect(probe.bad, '응답 4xx·5xx').toEqual([]);
    expect(probe.consoleErrors, '콘솔 오류').toEqual([]);
  });
});
