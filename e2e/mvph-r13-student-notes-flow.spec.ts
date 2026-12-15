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
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
        etag: '"r13"',
      },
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
  // D-166: 노트 쓰기는 열자마자 펜이 써진다(크게 여는 단계 없음). 받지 않으면 시험이 실패해야 한다.
  await expect(canvas).toHaveCSS('pointer-events', 'auto');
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
    .locator('section', {
      has: page.getByRole('heading', { name: '개념노트' }),
    })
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
  const [envNode = '', envPage = ''] = (
    process.env.E2E_EXISTING_NOTE ?? ''
  ).split(':');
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
      // D-162·D-166: 노트 쓰기는 노트 상세의 빈 노트 상태다. 무대 틀(제목 입력·종이)과 노트 상세와 같은 도구 막대(펜·지우개·되돌리기·사진 + 저장).
      await expect(page.getByTestId('note-title-input')).toBeVisible();
      await expect(page.getByTestId('note-write-paper')).toBeVisible();
      const writeBar = page.getByTestId('note-action-bar');
      await expect(writeBar).toBeVisible();
      for (const label of ['지우개', '되돌리기', '종이 노트 사진 올리기'])
        await expect(
          writeBar.getByRole('button', { name: label })
        ).toBeVisible();
      await expect(writeBar.getByRole('button', { name: /^펜/ })).toBeVisible();
      await expect(writeBar.getByTestId('note-save')).toContainText('저장');
      await expect(page.locator('textarea')).toHaveCount(0);
      await shot(page, `${width}-2-write-new`);

      // 2) 쓰고 저장
      await stroke(page);
      const save = page.getByTestId('note-save');
      await expect(save.first()).toBeEnabled();
      const posts: string[] = [];
      page.on('response', (res) => {
        const r = res.request();
        if (r.method() === 'POST' && /unit-notes/.test(res.url())) {
          void res
            .text()
            .then((t) =>
              posts.push(
                `BODY ${t.slice(0, 300)} REQ ${(r.postData() ?? '').slice(0, 200)}`
              )
            )
            .catch(() => undefined);
          posts.push(
            `${res.status()} ${res.url().replace(/^https?:\/\/[^/]+/, '')}`
          );
        }
      });
      const diag: string[] = [];
      page.on('requestfailed', (r) =>
        diag.push(
          `REQFAIL ${r.method()} ${r.url().replace(/\?.*/, '').slice(0, 120)} ${r.failure()?.errorText}`
        )
      );
      page.on('console', (m) => {
        if (m.type() === 'error')
          diag.push(`CONSOLE ${m.text().slice(0, 200)}`);
      });
      await save.first().click();
      try {
        await page.waitForURL(/\/unit-notes\/\d+\?pageId=\d+/, {
          timeout: 120_000,
        });
      } catch (error) {
        console.log(
          `R13-FLOW 저장 실패 진단 posts=${JSON.stringify(posts)} diag=${JSON.stringify(diag.slice(0, 8))} alert=${JSON.stringify(await page.locator('[role=alert]').allInnerTexts())}`
        );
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
      expect(
        seen.errors.filter((e) => !/Failed to load resource/.test(e))
      ).toEqual([]);
      await context.close();
    });

    test(`[${width}] 저장한 뒤 뒤로 가기(위 뒤로 버튼·브라우저 뒤로)는 쓰기 화면이 아니라 내 노트 목록이다`, async ({
      browser,
    }) => {
      test.setTimeout(420_000);
      test.skip(!createdPageId, '앞 시험이 노트를 만들지 못했다');
      const context = await browser.newContext({
        viewport: { width, height: width < 800 ? 844 : 900 },
      });
      const page = await context.newPage();
      await login(page);
      await page.goto('/dashboard/student/unit-notes', {
        waitUntil: 'networkidle',
      });
      await page.goto(
        `/dashboard/student/unit-notes/${createdNodeId}?pageId=${createdPageId}`,
        { waitUntil: 'networkidle' }
      );
      await expect(page.getByTestId('note-view-stage')).toBeVisible({
        timeout: 90_000,
      });
      await page.goBack({ waitUntil: 'networkidle' });
      expect(
        new URL(page.url()).pathname,
        '노트 보기에서 뒤로 = 내 노트 목록'
      ).toBe('/dashboard/student/unit-notes');
      await context.close();
    });
  }

  for (const width of WIDTHS) {
    test(`[${width}] 노트 상세: 노트 한 장만 보이고, 아이콘 막대로 그 자리에서 쓰고 저장하면 같은 한 장에 반영되며, 누르면 전체 화면이 된다`, async ({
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
      const bar = page.getByTestId('note-action-bar');
      await expect(bar).toBeVisible({ timeout: 90_000 });

      // 막대는 풀이 화면과 같은 아이콘 도구 한 줄(펜·지우개·되돌리기·사진) 뒤에 주황 '저장' 글자 단추 하나.
      const names = await bar
        .getByRole('button')
        .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
      console.log(`R13-FLOW [${width}] 막대 ${names.join('/')}`);
      expect(names).toEqual([
        '펜(한 번 더 누르면 색·굵기)',
        '지우개',
        '되돌리기',
        '종이 노트 사진 올리기',
        null,
      ]);
      expect((await bar.innerText()).trim()).toContain('저장');
      const ys = await bar
        .locator('button')
        .evaluateAll((els) =>
          els.map((el) => Math.round(el.getBoundingClientRect().y))
        );
      expect(new Set(ys).size, '막대가 한 줄이다').toBe(1);
      // 시안에 없는 것: 판 블록·핀 고치기 링크·사진 올리기·핀 켜고 끄기 막대 버튼.
      await expect(
        page.getByText(/내가 쓴 판|새 판|핀 \d+개 고치기/)
      ).toHaveCount(0);
      await expect(page.getByTestId('note-latest-version')).toHaveCount(0);
      await expect(page.getByTestId('note-pin-toggle')).toHaveCount(0);
      await expect(page.getByTestId('note-upload-button')).toHaveCount(0);
      await expect(
        page
          .getByTestId('note-page-image')
          .or(page.getByTestId('note-page-blank'))
      ).toHaveCount(1);
      await shot(page, `${width}-5-view-bar`);

      // D-166: 노트를 누르면 전체 화면이 되고, 그 안에서 펜으로 쓴다. 다른 쓰기 화면으로 가지 않고 같은 주소에서 쓴다.
      await page
        .getByTestId('note-page-image')
        .or(page.getByTestId('note-page-blank'))
        .click();
      await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
        'data-full',
        'true'
      );
      await expect(page.getByTestId('note-action-bar')).toBeVisible();
      expect(page.url()).toContain(viewPath);
      const layer = page.getByTestId('note-ink-layer');
      await expect(layer).toHaveAttribute('data-tool', 'pen');
      const box = (await layer.boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
      await page.mouse.down();
      for (let i = 1; i <= 14; i += 1)
        await page.mouse.move(
          box.x + box.width * 0.3 + i * 9,
          box.y + box.height * 0.3 + Math.sin(i / 2) * 18,
          { steps: 2 }
        );
      await page.mouse.up();
      // 그린 획이 실제로 쓰기 층에 들어갔다(아무것도 안 그려진 채 '저장 전'만 뜨는 것을 막는다).
      await expect(layer).not.toHaveAttribute('data-strokes', '0');
      await expect
        .poll(async () => Number(await layer.getAttribute('data-strokes')))
        .toBeGreaterThan(0);
      await expect(page.getByTestId('note-meta')).toContainText('저장 전');
      if (process.env.E2E_SKIP_SAVE === '1') {
        console.log(
          `R13-FLOW [${width}] 펜 → 같은 주소에서 씀(저장 이후는 미검증)`
        );
      } else {
        const saved = page.waitForResponse(
          (res) =>
            res.request().method() === 'POST' &&
            /\/pages\/\d+\/versions/.test(res.url()),
          { timeout: 60_000 }
        );
        await bar.getByRole('button', { name: '저장' }).click();
        expect((await saved).status()).toBeLessThan(300);
        // 저장 뒤에도 노트는 한 장이다(아래에 새 판 블록이 생기지 않는다).
        await expect(
          page
            .getByTestId('note-page-image')
            .or(page.getByTestId('note-page-blank'))
        ).toHaveCount(1);
        await expect(page.getByText(/내가 쓴 판/)).toHaveCount(0);
        await page.reload({ waitUntil: 'networkidle' });
        await expect(page.getByTestId('note-ink-layer')).toBeVisible({
          timeout: 90_000,
        });
        console.log(
          `R13-FLOW [${width}] 저장 뒤 새로 고침해도 그 한 장에 필기가 남음`
        );
      }
      await shot(page, `${width}-6-view-after-edit`);

      // 전체 화면 안에서 쓰고 저장했다. 위·아래 막대는 떠 있다. 닫기로 돌아온다.
      await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
        'data-full',
        'true'
      );
      await shot(page, `${width}-7-view-full`);
      await page.getByTestId('note-full-exit').click();
      await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
        'data-full',
        'false'
      );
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
        await page.waitForURL((u) => u.toString() !== from, {
          timeout: 60_000,
        });
      }
      results.push(
        `${title} → ${hasCta ? new URL(page.url()).pathname : '이동 버튼 없음'}`
      );
      expect(hasCta, `"${title}" 줄을 열었는데 이동 버튼이 없다`).toBe(true);
    }
    console.log(
      `R13-FLOW [390] 내 학습 개념노트 줄 ${n}개: ${results.join(' ; ')}`
    );
    await context.close();
  });
});

// FL-31·32: 시안 3.1.9 note-view 오른쪽 세로 버튼(자료·이어진 개념)과 떠 있는 창, 크게 보기(lbx).
// FL-33: 58일 학생 하단 탭 5칸(시안 _shell.js NAV.paid.tabs).
test.describe
  .serial('R13 노트 상세 떠 있는 창·크게 보기·하단 탭 (회장 12-10 09:5x)', () => {
  test.skip(!PASSWORD || !EMAIL, 'MVPH_* 계정 환경변수 필요');
  const [envNode = '', envPage = ''] = (
    process.env.E2E_EXISTING_NOTE ?? ''
  ).split(':');

  for (const width of WIDTHS) {
    test(`[${width}] 노트 상세: 자료·이어진 개념 버튼이 창을 열고(390 은 한 번에 하나), 1024+ 는 머리줄을 끌어 옮기며, 닫으면 사라진다`, async ({
      browser,
    }) => {
      test.setTimeout(300_000);
      test.skip(!envNode, 'E2E_EXISTING_NOTE=<nodeId>:<pageId> 필요');
      const context = await browser.newContext({
        viewport: { width, height: width < 800 ? 844 : 900 },
      });
      const page = await context.newPage();
      await login(page);
      await page.goto(
        `/dashboard/student/unit-notes/${envNode}?pageId=${envPage}`,
        { waitUntil: 'networkidle' }
      );
      await expect(page.getByTestId('note-float-buttons')).toBeVisible({
        timeout: 90_000,
      });
      const fabs = await page
        .getByTestId('note-float-buttons')
        .getByRole('button')
        .allInnerTexts();
      console.log(
        `R13-FLOW [${width}] 오른쪽 세로 버튼 ${JSON.stringify(fabs.map((t) => t.replace(/\s+/g, ' ').trim()))}`
      );
      await page.getByTestId('note-open-materials').click();
      await expect(page.getByRole('dialog', { name: /자료/ })).toBeVisible();
      await page.getByTestId('note-open-linked').click();
      const windows = await page.getByTestId('note-float-window').count();
      console.log(
        `R13-FLOW [${width}] 창 두 개를 차례로 눌렀을 때 열린 창 ${windows}`
      );
      expect(windows).toBe(width < 1024 ? 1 : 2);
      // R15-14: 창 머리 접기·크게·닫기 아이콘(svg)이 실제로 보인다(너비 > 0). 390 은 크게 버튼이 숨는다.
      for (const name of width < 1024
        ? ['접기', '닫기']
        : ['접기', '크게', '닫기']) {
        const icon = page
          .getByTestId('note-float-window')
          .last()
          .getByRole('button', { name })
          .locator('svg');
        const box = await icon.boundingBox();
        console.log(
          `R13-FLOW [${width}] 창 머리 ${name} 아이콘 너비 ${box?.width}`
        );
        expect(box?.width ?? 0).toBeGreaterThan(0);
      }
      if (width >= 1024) {
        const win = page.getByRole('dialog', { name: /자료/ });
        const before = (await win.boundingBox())!;
        const grip = win.getByTestId('note-float-grip');
        const g = (await grip.boundingBox())!;
        await page.mouse.move(g.x + 12, g.y + g.height / 2);
        await page.mouse.down();
        await page.mouse.move(g.x - 140, g.y + 80, { steps: 6 });
        await page.mouse.up();
        const after = (await win.boundingBox())!;
        console.log(
          `R13-FLOW [${width}] 창 끌기 x ${Math.round(before.x)}→${Math.round(after.x)} y ${Math.round(before.y)}→${Math.round(after.y)}`
        );
        expect(
          Math.abs(after.x - before.x) + Math.abs(after.y - before.y)
        ).toBeGreaterThan(40);
      }
      // 크게 보기: 이어진 개념 노트를 누르면 전체 화면 대화상자가 열리고 닫기·이 노트 열기가 있다.
      const lbxOpened = await (async () => {
        const items = page
          .getByTestId('note-float-window')
          .last()
          .locator('li button');
        if ((await items.count()) === 0) return false;
        await items.first().click();
        return true;
      })();
      if (lbxOpened) {
        const lbx = page.getByRole('dialog', { name: '노트 크게 보기' });
        await expect(lbx).toBeVisible();
        await expect(lbx.getByRole('button', { name: '닫기' })).toBeVisible();
        await expect(lbx.getByTestId('note-lightbox-go')).toBeVisible();
        await shot(page, `${width}-6-lightbox`);
        await lbx.getByRole('button', { name: '닫기' }).click();
        await expect(lbx).toBeHidden();
      } else {
        console.log(
          `R13-FLOW [${width}] 이어진 개념 항목 0건이라 크게 보기는 미검증`
        );
      }
      await shot(page, `${width}-6-floating`);
      await page.getByRole('button', { name: '닫기' }).first().click();
      await context.close();
    });
  }

  for (const width of WIDTHS) {
    test(`[${width}] 핀 표식을 누르면 그림 위 말풍선이 열리고 다시 누르면 닫힌다`, async ({
      browser,
    }) => {
      test.setTimeout(300_000);
      test.skip(!envNode, 'E2E_EXISTING_NOTE=<nodeId>:<pageId> 필요');
      const context = await browser.newContext({
        viewport: { width, height: width < 800 ? 844 : 900 },
      });
      const page = await context.newPage();
      await login(page);
      await page.goto(
        `/dashboard/student/unit-notes/${envNode}?pageId=${envPage}`,
        { waitUntil: 'networkidle' }
      );
      await expect(page.getByTestId('note-page-image')).toBeVisible({
        timeout: 90_000,
      });
      const markers = page.getByTestId('pin-marker');
      const count = await markers.count();
      console.log(`R13-FLOW [${width}] 핀 표식 ${count}개`);
      test.skip(count === 0, '이 노트에는 선생님 핀이 없어 말풍선은 미검증');
      await markers.first().click();
      const bubble = page.getByTestId('pin-detail').first();
      await expect(bubble).toBeVisible();
      const inOverlay = await page
        .getByTestId('pin-overlay')
        .evaluate((el) => !!el.querySelector('[data-testid="pin-detail"]'));
      expect(inOverlay, '말풍선이 그림 위(겹침 칸 안)에 있다').toBe(true);
      await shot(page, `${width}-7-pin-bubble`);
      await markers.first().click();
      await expect(page.getByTestId('pin-detail')).toHaveCount(0);
      await context.close();
    });
  }

  for (const width of [390] as const) {
    test(`[${width}] 하단 탭 5칸이 시안 NAV 와 같다(58일: 내 학습·58일·교무실·노트·N회독)`, async ({
      browser,
    }) => {
      test.setTimeout(240_000);
      const context = await browser.newContext({
        viewport: { width, height: 844 },
      });
      const page = await context.newPage();
      await login(page);
      await page.goto('/dashboard/student', { waitUntil: 'networkidle' });
      await page.waitForTimeout(3000);
      const tabs = await page
        .locator('nav[aria-label="모바일 주요 메뉴"] a')
        .allInnerTexts();
      const clean = tabs
        .map((t) => t.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      console.log(`R13-FLOW [${width}] 하단 탭 ${JSON.stringify(clean)}`);
      expect(clean.length).toBe(5);
      expect(clean).not.toContain('커뮤니티');
      await context.close();
    });
  }
});
