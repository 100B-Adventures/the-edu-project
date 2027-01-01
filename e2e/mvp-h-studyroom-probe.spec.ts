import { type Page, expect, test } from '@playwright/test';

const ROOM = Number(process.env.S_ROOM || 759);

const login = async (page: Page, email: string) => {
  await page.goto('/login?email=1', { waitUntil: 'load' });
  const e = page.getByTestId('login-email-input');
  const p = page.getByTestId('login-password-input');
  await expect(async () => {
    await e.fill(email);
    await p.fill(process.env.MVPH_PASSWORD || '');
    await expect(e).toHaveValue(email, { timeout: 1000 });
  }).toPass({ timeout: 60000 });
  await Promise.all([
    page.waitForURL(/\/dashboard\//, { timeout: 60000 }),
    p.press('Enter'),
  ]);
};

for (const width of [1440, 390]) {
  test(`probe ${width}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await login(page, process.env.MVPH_TEACHER_EMAIL!);
    await page
      .goto(`/study-rooms/${ROOM}/homework`, { waitUntil: 'networkidle' })
      .catch(() => {});
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => {
      const out: Record<string, unknown> = {};
      out.mains = document.querySelectorAll('main').length;
      const btn = [...document.querySelectorAll('button')].find((b) =>
        (b.textContent || '').includes('프리뷰')
      );
      out.previewFound = !!btn;
      if (btn) {
        const chain: string[] = [];
        for (let n: Element | null = btn; n; n = n.parentElement)
          chain.push(
            n.tagName.toLowerCase() +
              (n.getAttribute('role') ? `[${n.getAttribute('role')}]` : '')
          );
        out.chain = chain.slice(0, 12).join('<');
        out.inFirstMain = !!document.querySelector('main')?.contains(btn);
        const r = btn.getBoundingClientRect();
        out.rect = [r.x, r.y, r.width, r.height];
      }
      return out;
    });
    console.log('PROBE', width, JSON.stringify(info));
    const snap = () =>
      page.evaluate(() => {
        const m = document.querySelector('main') || document.body;
        return `${location.pathname}|${m.innerText.length}|${m.innerText.slice(0, 120).replace(/\s+/g, ' ')}`;
      });
    const btn = page.getByTestId('room-preview-button');
    const before = await snap();
    await btn.click({ timeout: 5000 });
    await page.waitForTimeout(1500);
    const after = await snap();
    console.log('PROBE', width, 'preview before', before);
    console.log(
      'PROBE',
      width,
      'preview after ',
      after,
      'btnText=',
      await btn.textContent().catch(() => 'gone')
    );
    await page.goto(`/study-rooms/${ROOM}/homework`, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const link = page
      .getByTestId('upcoming-homework')
      .getByRole('link')
      .first();
    if (await link.count()) {
      try {
        await link.click({ timeout: 5000 });
        console.log('PROBE', width, 'upcoming click ok', page.url());
      } catch (error) {
        console.log(
          'PROBE',
          width,
          'upcoming click FAIL',
          String(error).slice(0, 700)
        );
      }
    } else console.log('PROBE', width, 'no upcoming link');
    await ctx.close();
  });
}
