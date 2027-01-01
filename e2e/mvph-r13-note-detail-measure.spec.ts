// 노트 상세: 시안 v3.1.9 note.view 와 같은 폭에서 요소별로 잰 값(회장 12-10 20:30)을 시험으로 남긴다.
// 시안 값 출처: scripts/measure-note-view.mjs proto <폭> (note-view.html 의 .meta h1·.paper·.nav·.fab·.acts).
// T-ELM-NV-MEASURE: 시안과 다르면 실패한다. 전체 화면(T-ELM-NV-FULL)은 종이가 화면을 채우고 막대가 화면 안에 있어야 한다.
import { type Page, expect, test } from '@playwright/test';

const EMAIL = process.env.MVPH_STUDENT_EMAIL;
const PASSWORD = process.env.MVPH_PASSWORD;
const NOTE =
  process.env.NOTE_PATH || '/dashboard/student/unit-notes/16?pageId=4644';
const WIDTHS = [390, 1024, 1280] as const;

const login = async (page: Page) => {
  await page.goto('/login?email=1', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').fill(EMAIL as string);
  await page.getByTestId('login-password-input').fill(PASSWORD as string);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), {
      timeout: 180_000,
    }),
    page.keyboard.press('Enter'),
  ]);
};

const css = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        fs: s.fontSize,
        fw: s.fontWeight,
        color: s.color,
        h: el.getBoundingClientRect().height,
      };
    });

for (const w of WIDTHS) {
  test(`T-ELM-NV-MEASURE 노트 상세 글자·굵기·색이 시안과 같다 (${w})`, async ({
    page,
  }) => {
    test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
    await page.setViewportSize({ width: w, height: 900 });
    await login(page);
    await page.goto(NOTE, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('note-view-stage').waitFor({ timeout: 180_000 });
    const h1 = await css(page, '[data-testid=note-view-stage] h1');
    expect(h1.fw).toBe('900');
    expect(h1.fs).toBe(w >= 1024 ? '22px' : '20px');
    expect(
      await page.locator('[data-testid=note-view-stage] h1').first().innerText()
    ).toContain('개념노트');
    const meta = await css(page, '[data-testid=note-meta]');
    expect(meta).toMatchObject({
      fs: '13.5px',
      fw: '700',
      color: 'rgb(107, 114, 128)',
    });
    expect(await page.getByTestId('note-meta').innerText()).toContain(
      '편집 중 · 자동 저장'
    );
    if (w >= 1024) {
      const on = await css(
        page,
        '[data-testid=odok-sidebar] a[aria-current=page]'
      );
      expect(on).toMatchObject({
        fs: '15.5px',
        color: 'rgb(184, 56, 15)',
        h: 44,
      });
      const sub = await page.getByTestId('shell-sub').innerText();
      expect(sub.length).toBeGreaterThan(0);
    }
  });

  test(`T-ELM-NV-FULL 전체 화면이면 종이 영역이 화면 전체이고 막대는 화면 안에 있다 (${w})`, async ({
    page,
  }) => {
    test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
    await page.setViewportSize({ width: w, height: 900 });
    await login(page);
    await page.goto(NOTE, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('note-zoom-button').waitFor({ timeout: 180_000 });
    await page.getByTestId('note-zoom-button').click();
    const stage = await page.getByTestId('note-view-stage').boundingBox();
    expect(stage).toMatchObject({ x: 0, y: 0, width: w, height: 900 });
    const bar = await page.getByTestId('note-action-bar').boundingBox();
    expect(bar!.y + bar!.height).toBeLessThanOrEqual(900);
    expect(bar!.x).toBeGreaterThanOrEqual(0);
    expect(bar!.x + bar!.width).toBeLessThanOrEqual(w);
    // 왼쪽 메뉴는 문서에 있지만 전체 화면 막 밑에 가려진다(그 자리를 누르면 막이 받는다).
    expect(
      await page.evaluate(
        () =>
          document
            .elementFromPoint(20, 450)
            ?.closest('[data-testid=odok-sidebar]') === null
      )
    ).toBe(true);
    for (const b of await page
      .getByTestId('note-action-bar')
      .locator('button')
      .all()) {
      const svg = await b.locator('svg').first().boundingBox();
      expect(svg!.width).toBeGreaterThanOrEqual(16);
    }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('note-view-stage')).toHaveAttribute(
      'data-full',
      'false'
    );
  });
}

// 문제 풀이는 칸을 누르면 셸이 화면 전체를 덮는다(시안 solve.html:793·824~825). 노트 쓰기는 누를 것 없이 열자마자 종이 위에 바로 쓴다(D-162 쓰기 바로 시작).
const FULL_SCREENS = [
  {
    name: '문제 풀이',
    path: '/open-challenge/4006',
    click: '[data-testid=solve-problem] p.whitespace-pre-line',
  },
] as const;
for (const screen of FULL_SCREENS) {
  for (const w of WIDTHS) {
    test(`T-ELM-EDIT-FULL ${screen.name} 전체 화면은 화면 전부를 덮고 막대가 화면 안에 있다 (${w})`, async ({
      page,
    }) => {
      test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
      await page.setViewportSize({ width: w, height: 900 });
      await login(page);
      await page.goto(screen.path, { waitUntil: 'domcontentloaded' });
      await page.getByTestId('edit-shell-root').waitFor({ timeout: 180_000 });
      await page
        .locator(screen.click)
        .first()
        .click({ position: { x: 20, y: 8 } });
      await expect(page.getByTestId('edit-shell-root')).toHaveAttribute(
        'data-full',
        'true'
      );
      const root = await page.getByTestId('edit-shell-root').boundingBox();
      expect(root).toMatchObject({ x: 0, y: 0, width: w, height: 900 });
      for (const id of ['edit-shell-header', 'edit-bottom-bar']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(w);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(900);
      }
      await page.getByTestId('edit-full-exit').click();
      await expect(page.getByTestId('edit-shell-root')).toHaveAttribute(
        'data-full',
        'false'
      );
    });
  }
}

for (const w of WIDTHS) {
  test(`T-ELM-WRITE-NOW 노트 쓰기는 열자마자 종이 위에 바로 쓰고 저장 단추가 막대 안에 있다 (${w})`, async ({
    page,
  }) => {
    test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
    await page.setViewportSize({ width: w, height: 900 });
    await login(page);
    await page.goto('/dashboard/student/unit-notes/17/write', {
      waitUntil: 'domcontentloaded',
    });
    await page.getByTestId('note-write-paper').waitFor({ timeout: 180_000 });
    // 칸을 누를 필요 없이 이미 쓰는 상태: 도구 막대와 저장 단추가 보인다.
    await expect(page.getByTestId('note-view-stage')).toBeVisible();
    await expect(page.getByTestId('edit-tools')).toBeVisible();
    await expect(page.getByTestId('note-save')).toBeVisible();
    for (const id of ['note-write-paper', 'note-save']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(w);
    }
  });
}

// D12/E2E: 위 막대 뒤로가기, 문제풀이 칸 안의 글자 버튼 없음(시안 solve.html 에 없음), 빈 단원의 추가 입구.
test('T-ELM-TOPBACK 노트 쓰기에서 위 막대 뒤로가기는 내 노트 목록으로 간다 (1280)', async ({
  page,
}) => {
  test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page);
  await page.goto('/dashboard/student/unit-notes', {
    waitUntil: 'domcontentloaded',
  });
  await page.getByTestId('odok-sidebar').waitFor({ timeout: 180_000 });
  await page.goto('/dashboard/student/unit-notes/17/write', {
    waitUntil: 'domcontentloaded',
  });
  await page.getByTestId('note-write-paper').waitFor({ timeout: 180_000 });
  await page
    .getByRole('button', { name: /뒤로/ })
    .or(page.getByRole('link', { name: /뒤로/ }))
    .first()
    .click();
  await page.waitForURL(
    (u) => /\/dashboard\/student\/unit-notes\/?$/.test(u.pathname),
    { timeout: 60_000 }
  );
});

test('T-ELM-NOZOOM 문제풀이 칸 안에 문제 크게·풀이 크게 글자 버튼이 없다 (1280)', async ({
  page,
}) => {
  test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page);
  await page.goto('/open-challenge/4006', { waitUntil: 'domcontentloaded' });
  await page.getByTestId('edit-shell-root').waitFor({ timeout: 180_000 });
  await expect(page.getByTestId('solve-zoom-problem')).toHaveCount(0);
  await expect(page.getByTestId('solve-zoom-pad')).toHaveCount(0);
});

test('T-ELM-EMPTYUNIT 빈 단원 쓰기 화면은 개념노트 추가 화면으로 열린다 (1024)', async ({
  page,
}) => {
  test.skip(!EMAIL || !PASSWORD, '계정 환경변수 필요');
  await page.setViewportSize({ width: 1024, height: 900 });
  await login(page);
  await page.goto('/dashboard/student/unit-notes/17/write', {
    waitUntil: 'domcontentloaded',
  });
  await page.getByTestId('note-write-paper').waitFor({ timeout: 180_000 });
  await expect(page.getByTestId('note-save')).toBeVisible();
});
