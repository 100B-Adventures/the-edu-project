// R13 흐름: 회장 12-10 지적 5건(개념노트 추가·목록 표시·상세 하단 막대·펜 수정·개념노트 누름)을
// 학생이 실제로 누르는 순서대로 끝까지 따라간다. 시안 v3.1.9 note.list / note.write / note.view / today 기준.
// 실행: MVPH_STUDENT_EMAIL, MVPH_PASSWORD + E2E_BASE_URL (playwright.mvph-r13.config.ts)
import { type Page, expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PASSWORD = process.env.MVPH_PASSWORD;
const EMAIL = process.env.MVPH_STUDENT_EMAIL;
const OUT =
  process.env.FLOW_CAPTURE_DIR ||
  path.join(process.cwd(), 'test-results-mvph-r13', 'png');
const WIDTHS = [390, 1024, 1280] as const;

// 미리보기 주소(임시 터널)는 R2 버킷 CORS 허용 목록 밖이라 직접 PUT 이 막힌다(환경 한계, D-157: 버킷 CORS 는 건드리지 않는다).
// E2E_STUB_R2=1 이면 업로드 PUT 만 시험 쪽에서 200 으로 받고, 나머지(presign·쪽 추가·판 저장)는 실서버로 간다.
const stubR2 = async (page: Page) => {
  if (process.env.E2E_STUB_R2 !== '1') return;
  await page.route(/r2\.cloudflarestorage\.com/, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', etag: '"r13"' },
      body: '',
    })
  );
};

const login = async (page: Page) => {
  await stubR2(page);
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith('/login'), {
      timeout: 180_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const shot = async (page: Page, name: string) => {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
};

const stroke = async (page: Page) => {
  const canvas = page.locator('canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width * 0.25;
  const y = box.y + box.height * 0.3;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 14; i += 1) {
    await page.mouse.move(x + i * 9, y + Math.sin(i / 2) * 18, { steps: 2 });
  }
  await page.mouse.up();
};

const conceptCards = (page: Page) =>
  page
    .getByTestId('notes-below')
    .locator('section', { has: page.getByRole('heading', { name: '개념노트' }) })
    .first()
    .locator('a[aria-label$="열기"]');

const hrefs = async (page: Page) =>
  (await conceptCards(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('href') ?? '')
  )) as string[];

const watch = (page: Page) => {
  const bad: string[] = [];
  const errors: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400 && !/_next|favicon|\.png|\.jpg/.test(res.url()))
      bad.push(`${res.status()} ${res.url().slice(0, 110)}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 140));
  });
  return { bad, errors };
};

test.describe.serial('R13 학생 노트 흐름 (회장 지적 5건)', () => {
  test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
  // 저장이 안 되는 환경(미리보기 터널은 R2 CORS 밖)에서는 E2E_EXISTING_NOTE=<nodeId>:<pageId> 로 이미 있는 노트에서
  // 막대·펜 이동까지만 실측하고, 저장 이후 단언은 E2E_SKIP_SAVE=1 로 건너뛴다(건너뛴 사실을 로그에 남긴다).
  const [envNode = '', envPage = ''] = (process.env.E2E_EXISTING_NOTE ?? '').split(':');
  let createdPageId = envPage;
  let createdNodeId = envNode;

  for (const width of WIDTHS) {
    test(`[${width}] 내 노트 → 개념노트 추가 → 쓰고 저장 → 새 노트가 열리고 목록에 한 장 늘어난다`, async ({
      browser,
    }) => {
      test.setTimeout(420_000);
      const context = await browser.newContext({
        viewport: { width, height: width < 800 ? 844 : 900 },
      });
      const page = await context.newPage();
      const seen = watch(page);
      await login(page);
      await page.goto('/dashboard/student/unit-notes', {
        waitUntil: 'networkidle',
      });
      await expect(page.getByTestId('notes-below')).toBeVisible({
        timeout: 90_000,
      });
      const before = await hrefs(page);
      await shot(page, `${width}-1-list-before`);

      // 1) 회장 ①: '개념노트 추가'가 이미 있던 쪽이 아니라 새 쓰기 화면을 연다.
      await page.getByRole('link', { name: /개념노트 더하기$/ }).click();
      await page.waitForURL(/\/unit-notes\/\d+\/write$/, { timeout: 60_000 });
      const writeUrl = new URL(page.url());
      expect(writeUrl.search, '새 노트는 pageId 없이 열린다').toBe('');
      await expect(page.getByText('개념노트 쓰기').first()).toBeVisible();
      await expect(page.locator('textarea').first()).toHaveValue('');
      await shot(page, `${width}-2-write-new`);

      // 2) 쓰고 저장
      await stroke(page);
      await page.locator('textarea').first().fill(`R13-${width} ${Date.now()}`);
      const save = page.getByRole('button', { name: /^(노트 저장|저장)$/ });
      await expect(save.first()).toBeEnabled();
      const posts: string[] = [];
      page.on('response', (res) => {
        const r = res.request();
        if (r.method() === 'POST' && /unit-notes/.test(res.url())) {
          void res.text().then((t) => posts.push(`BODY ${t.slice(0, 300)} REQ ${(r.postData() ?? '').slice(0, 200)}`)).catch(() => undefined);
          posts.push(`${res.status()} ${res.url().replace(/^https?:\/\/[^/]+/, '')}`);
        }
      });
      const diag: string[] = [];
      page.on('requestfailed', (r) => diag.push(`REQFAIL ${r.method()} ${r.url().replace(/\?.*/, '').slice(0, 120)} ${r.failure()?.errorText}`));
      page.on('console', (m) => {
        if (m.type() === 'error') diag.push(`CONSOLE ${m.text().slice(0, 200)}`);
      });
      await save.first().click();
      try {
        await page.waitForURL(/\/unit-notes\/\d+\?pageId=\d+/, {
          timeout: 120_000,
        });
      } catch (error) {
        console.log(`R13-FLOW 저장 실패 진단 posts=${JSON.stringify(posts)} diag=${JSON.stringify(diag.slice(0, 8))} alert=${JSON.stringify(await page.locator('[role=alert]').allInnerTexts())}`);
        throw error;
      }
      const viewUrl = new URL(page.url());
      const newPageId = viewUrl.searchParams.get('pageId')!;
      expect(before.some((h) => h.includes(`pageId=${newPageId}`))).toBe(false);
      await expect(page.getByTestId('note-viewer')).toBeVisible();
      await shot(page, `${width}-3-view-new`);
      createdPageId = newPageId;
      createdNodeId = viewUrl.pathname.split('/')[4] ?? '';

      // 3) 회장 ②: 목록에 새 노트가 한 장 늘어난다.
      await page.goto('/dashboard/student/unit-notes', {
        waitUntil: 'networkidle',
      });
      await expect(page.getByTestId('notes-below')).toBeVisible({
        timeout: 90_000,
      });
      // 저장한 단원이 펼쳐지도록 그 단원 폴더를 누른다(첫 단원이 아닐 수 있다).
      const after = await hrefs(page);
      const found = after.some((h) => h.includes(`pageId=${newPageId}`));
      console.log(
        `R13-FLOW [${width}] 목록 ${before.length}장 → ${after.length}장 · 새 쪽 ${newPageId} 목록에 ${found ? '있음' : '없음'} · 저장 요청 ${posts.join(' | ')}`
      );
      await shot(page, `${width}-4-list-after`);
      expect(after.length).toBe(before.length + 1);
      expect(found).toBe(true);
      expect(seen.errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
      await context.close();
    });
  }

  for (const width of WIDTHS) {
    test(`[${width}] 노트 상세: 하단 도구 막대가 시안대로 한 줄이고, 펜을 누르면 그 노트를 고쳐 쓰고 저장하면 상세 본문에 새 판이 보인다`, async ({
      browser,
    }) => {
      test.setTimeout(420_000);
      test.skip(!createdPageId, '앞 시험이 노트를 만들지 못했다');
      const context = await browser.newContext({
        viewport: { width, height: width < 800 ? 844 : 900 },
      });
      const page = await context.newPage();
      await login(page);
      const viewPath = `/dashboard/student/unit-notes/${createdNodeId}?pageId=${createdPageId}`;
      await page.goto(viewPath, { waitUntil: 'networkidle' });
      await expect(page.getByTestId('note-action-bar')).toBeVisible({
        timeout: 90_000,
      });

      // 회장 ③: 도구 막대는 펜·지우개·핀 표시 끄기·저장 한 줄(같은 높이).
      const bar = page.getByTestId('note-action-bar');
      const ys = await bar.locator('a,button').evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().y))
      );
      const labels = await bar.locator('a,button').allInnerTexts();
      console.log(`R13-FLOW [${width}] 막대 ${labels.join('/')} y=${JSON.stringify(ys)}`);
      expect(labels).toEqual(['펜', '지우개', '핀 표시 끄기', '저장']);
      expect(new Set(ys).size, '막대가 한 줄이다').toBe(1);
      if (width < 1024) {
        const tabs = await page.locator('nav a').allInnerTexts();
        console.log(`R13-FLOW [${width}] 하단 탭 ${tabs.map((t) => t.trim()).filter(Boolean).join('/')}`);
      }
      await shot(page, `${width}-5-view-bar`);

      // 회장 ④: 펜 → 그 노트의 쓰기 화면 → 쓰고 저장 → 상세 본문에 새 판.
      await bar.getByRole('link', { name: '펜' }).click();
      await page.waitForURL(
        new RegExp(`/unit-notes/${createdNodeId}/write\\?pageId=${createdPageId}$`),
        { timeout: 60_000 }
      );
      await expect(page.locator('canvas').first()).toBeVisible({ timeout: 60_000 });
      if (process.env.E2E_SKIP_SAVE === '1') {
        console.log(`R13-FLOW [${width}] 펜 → ${new URL(page.url()).pathname}${new URL(page.url()).search} (저장 이후는 R2 CORS 로 미검증)`);
        await context.close();
        return;
      }
      await stroke(page);
      const memo = `R13-fix-${width}-${Date.now()}`;
      await page.locator('textarea').first().fill(memo);
      await page.getByRole('button', { name: /^(새 판 저장|저장)$/ }).first().click();
      await page.waitForURL(
        new RegExp(`/unit-notes/${createdNodeId}\\?pageId=${createdPageId}$`),
        { timeout: 120_000 }
      );
      const latest = page.getByTestId('note-latest-version');
      await expect(latest).toBeVisible({ timeout: 60_000 });
      await expect(latest).toContainText(memo);
      console.log(
        `R13-FLOW [${width}] 펜 수정 저장 뒤 상세 본문 "${(await latest.innerText()).replace(/\s+/g, ' ').slice(0, 60)}" 보임`
      );
      await shot(page, `${width}-6-view-after-edit`);
      await context.close();
    });
  }

  test('[390] 내 학습의 개념노트 줄을 열면 개념노트 쓰기로 가는 버튼이 있고, 누르면 이동한다', async ({
    browser,
  }) => {
    test.setTimeout(300_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await login(page);
    await page.goto('/dashboard/student', { waitUntil: 'networkidle' });
    const rows = page
      .getByTestId('today-task-row')
      .filter({ hasText: '개념노트' });
    await expect(rows.first()).toBeVisible({ timeout: 90_000 });
    const n = await rows.count();
    const results: string[] = [];
    for (let i = 0; i < n; i += 1) {
      await page.goto('/dashboard/student', { waitUntil: 'networkidle' });
      const row = page
        .getByTestId('today-task-row')
        .filter({ hasText: '개념노트' })
        .nth(i);
      const title = (await row.getByRole('button').first().innerText())
        .replace(/\s+/g, ' ')
        .slice(0, 30);
      if ((await row.getAttribute('data-open')) !== 'true')
        await row.getByRole('button').first().click();
      const cta = row.getByRole('link').last();
      const hasCta = (await cta.count()) > 0;
      const from = page.url();
      if (hasCta) {
        await cta.click();
        await page.waitForURL((u) => u.toString() !== from, { timeout: 60_000 });
      }
      results.push(`${title} → ${hasCta ? new URL(page.url()).pathname : '이동 버튼 없음'}`);
      expect(hasCta, `"${title}" 줄을 열었는데 이동 버튼이 없다`).toBe(true);
    }
    console.log(`R13-FLOW [390] 내 학습 개념노트 줄 ${n}개: ${results.join(' ; ')}`);
    await context.close();
  });
});
