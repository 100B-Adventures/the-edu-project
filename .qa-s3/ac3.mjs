import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = process.env.BASE; const OUT = process.env.OUT;
const EMAIL = process.env.MVPH_STUDENT_EMAIL, PW = process.env.MVPH_PASSWORD;
const TEACHER = process.env.MVPH_TEACHER_EMAIL;
const results = [];
const rec = (w, step, status, detail = {}) => { results.push({ w, step, status, ...detail }); console.log(w, step, status, JSON.stringify(detail).slice(0, 300)); };
const SUBMIT = process.env.DO_SUBMIT === '1';

async function mk(browser, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(60000); page.setDefaultNavigationTimeout(120000);
  const log = { api: [], con: [], perr: [] };
  page.on('response', (r) => { const s = r.status(); if (s >= 400 && !r.url().includes('kauth')) log.api.push(`${s} ${r.request().method()} ${r.url().slice(0, 140)}`); });
  page.on('console', (m) => { if (m.type() === 'error') log.con.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => log.perr.push(String(e).slice(0, 200)));
  return { ctx, page, log };
}
async function overflow(page) { return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })); }
async function snap(page, w, name) { const p = `${OUT}/${w}-${name}.png`; await page.screenshot({ path: p }); return p; }
function drain(log) { const o = { api4xx5xx: [...log.api], console: [...log.con], pageerror: [...log.perr] }; log.api.length = 0; log.con.length = 0; log.perr.length = 0; return o; }

async function login(page, email) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.getByTestId('login-email-input').fill(email);
  await page.getByTestId('login-password-input').fill(PW);
  const t0 = Date.now();
  await page.getByTestId('login-submit-button').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 90000 });
  return Date.now() - t0;
}

async function run(browser, w) {
  // A. 카카오
  {
    const { ctx, page, log } = await mk(browser, w);
    try {
      await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
      const a = page.getByRole('link', { name: '카카오로 로그인' });
      const href = await a.getAttribute('href');
      const vis = await a.isVisible();
      const box = await a.boundingBox();
      await snap(page, w, 'A-login');
      let finalUrl = '', err = null, ms = -1;
      const t0 = Date.now();
      page.on('request', (rq) => { if (!finalUrl && rq.url().startsWith('https://kauth.kakao.com/oauth/authorize')) { finalUrl = rq.url(); ms = Date.now() - t0; } });
      await a.click();
      for (let i = 0; i < 100 && !finalUrl; i++) await page.waitForTimeout(200);
      if (!finalUrl) err = 'no kauth request in 20s';
      await page.waitForTimeout(1500);
      const landedUrl = page.url().replace(/\?.*/, '');
      let q = {}; try { const u = new URL(finalUrl); q = { host: u.host, path: u.pathname, client_id: u.searchParams.get('client_id') ? 'present' : 'MISSING', redirect_uri: u.searchParams.get('redirect_uri') }; } catch {}
      rec(w, 'A-kakao', finalUrl.includes('kauth.kakao.com/oauth/authorize') && q.client_id === 'present' && q.redirect_uri ? 'pass' : 'fail', { ms, visible: vis, box, q, err, landedAfterRedirect: landedUrl, hrefHasClient: /client_id=[0-9a-f]+/.test(href || ''), ...drain(log) });
    } catch (e) { rec(w, 'A-kakao', 'fail', { err: String(e).slice(0, 200) }); }
    await ctx.close();
  }
  // B~D 학생 로그인 세션
  const { ctx, page, log } = await mk(browser, w);
  try {
    const ms = await login(page, EMAIL);
    await page.waitForLoadState('networkidle').catch(() => {});
    await snap(page, w, 'B-after-login');
    rec(w, 'B1-email-login', 'pass', { ms, url: page.url().replace(BASE, ''), overflow: await overflow(page), ...drain(log) });
  } catch (e) { rec(w, 'B1-email-login', 'fail', { err: String(e).slice(0, 200), ...drain(log) }); await ctx.close(); return; }

  // B2 프로필 메뉴
  const item = (t) => (w === 1440 ? page.getByRole('menuitem', { name: t, exact: true }) : page.getByRole('button', { name: t, exact: true }));
  async function openMenu() {
    if (w === 1440) { await page.getByRole('img', { name: '프로필 사진' }).first().click(); }
    else { await page.getByRole('button', { name: '햄버거 메뉴' }).click(); }
    await item('마이페이지').waitFor({ state: 'visible', timeout: 30000 });
  }
  try {
    await page.goto(`${BASE}/community/column`, { waitUntil: 'networkidle' });
    await openMenu();
    const items = await Promise.all(['마이페이지', '환경설정', '로그아웃'].map((t) => item(t).isVisible()));
    await snap(page, w, 'B2-menu-open');
    rec(w, 'B2-menu-open', items.every(Boolean) ? 'pass' : 'fail', { items, ...drain(log) });
    for (const [label, pat] of [['마이페이지', /\/mypage|\/dashboard/], ['환경설정', /\/settings/]]) {
      try {
        await item(label).click();
        await page.waitForURL(pat, { timeout: 90000 });
        await page.waitForLoadState('networkidle').catch(() => {});
        const ok = !(await page.getByText(/오류|에러가 발생|Application error/).first().isVisible().catch(() => false));
        await snap(page, w, `B2-${label}`);
        rec(w, `B2-${label}`, ok ? 'pass' : 'fail', { url: page.url().replace(BASE, ''), overflow: await overflow(page), ...drain(log) });
      } catch (e) { rec(w, `B2-${label}`, 'fail', { url: page.url().replace(BASE, ''), err: String(e).slice(0, 150), ...drain(log) }); }
      await page.goto(`${BASE}/community/column`, { waitUntil: 'networkidle' });
      await openMenu();
    }
    await page.keyboard.press('Escape');
  } catch (e) { rec(w, 'B2-menu', 'fail', { err: String(e).slice(0, 200), ...drain(log) }); }

  // C 칼럼
  try {
    await page.goto(`${BASE}/community/column`, { waitUntil: 'networkidle' });
    const links = page.locator('a[href^="/community/column/"]').filter({ hasNot: page.locator('[href$="/new"]') });
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute('href')).filter((h) => /\/community\/column\/\d+$/.test(h)));
    await snap(page, w, 'C-column-list');
    const lov = await overflow(page);
    if (!hrefs.length) { rec(w, 'C-column', 'fail', { reason: 'no detail links', overflow: lov, ...drain(log) }); }
    else {
      const listLog = drain(log);
      await page.locator(`a[href="${hrefs[0]}"]`).first().click();
      await page.waitForURL(/\/community\/column\/\d+$/, { timeout: 90000 });
      await page.waitForLoadState('networkidle').catch(() => {});
      const h1 = (await page.locator('h1').first().textContent().catch(() => ''))?.trim().slice(0, 60);
      await snap(page, w, 'C-column-detail');
      rec(w, 'C-column', h1 ? 'pass' : 'fail', { listCount: hrefs.length, detail: page.url().replace(BASE, ''), h1, listOverflow: lov, detailOverflow: await overflow(page), list: listLog, detail_log: drain(log) });
    }
  } catch (e) { rec(w, 'C-column', 'fail', { err: String(e).slice(0, 200), ...drain(log) }); }

  // D 오픈챌린지·제출
  try {
    await page.goto(`${BASE}/open-challenge`, { waitUntil: 'networkidle' });
    const redirectUrl = page.url().replace(BASE, '');
    await snap(page, w, 'D1-home-list');
    let hrefs = await page.locator('a[href^="/open-challenge/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))].filter((h) => /\/open-challenge\/\d+$/.test(h)));
    let from = 'home';
    { await page.goto(`${BASE}/challenges`, { waitUntil: 'networkidle' }); hrefs = [...new Set([...hrefs, ...(await page.locator('a[href^="/open-challenge/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))].filter((h) => /\/open-challenge\/\d+$/.test(h))))])]; from = 'home+challenges'; await snap(page, w, 'D1-challenges'); }
    rec(w, 'D1-list', hrefs.length ? 'pass' : 'fail', { openChallengeRedirectsTo: redirectUrl, links: hrefs.length, from, ...drain(log) });
    const EX = process.env.EXCLUDE || '';
    const fresh = hrefs.filter((h) => !h.endsWith('/' + EX));
    const target = (fresh.length ? fresh : hrefs)[0];
    await page.goto(`${BASE}${target}`, { waitUntil: 'networkidle' });
    const landed = page.url().replace(BASE, '');
    await snap(page, w, 'D2-solve');
    const choice = page.getByTestId('choice-option-0');
    const short = page.getByTestId('short-answer-input');
    const kind = (await choice.count()) ? 'choice' : (await short.count()) ? 'short' : 'none';
    const btn = page.getByTestId('challenge-submit-button');
    rec(w, 'D2-solve-open', kind !== 'none' && (await btn.count()) ? 'pass' : (landed.includes('solution') || landed.includes('result') ? 'info' : 'fail'), { target, landed, kind, submitBtn: await btn.count(), overflow: await overflow(page), ...drain(log) });
    if (kind !== 'none') {
      if (kind === 'choice') await choice.click(); else await short.fill('1');
      const enabled = await btn.isEnabled();
      await snap(page, w, 'D3-answer-selected');
      rec(w, 'D3-answer', enabled ? 'pass' : 'fail', { submitEnabled: enabled, label: (await btn.textContent())?.trim() });
      if (SUBMIT && enabled) {
        const t0 = Date.now();
        await btn.click();
        const prompt = page.getByText('손풀이 없이 제출할까요?');
        if (await prompt.isVisible({ timeout: 4000 }).catch(() => false)) { await snap(page, w, 'D4-empty-prompt'); await page.getByRole('button', { name: '손풀이 없이 제출' }).click(); }
        await page.waitForURL((u) => !/\/open-challenge\/\d+$/.test(u.pathname) || false, { timeout: 90000 }).catch(() => {});
        await page.waitForLoadState('networkidle').catch(() => {});
        await snap(page, w, 'D5-after-submit');
        rec(w, 'D4-submit', 'observed', { ms: Date.now() - t0, url: page.url().replace(BASE, ''), overflow: await overflow(page), ...drain(log) });
      } else if (enabled) {
        await btn.click();
        const prompt = await page.getByText('손풀이 없이 제출할까요?').isVisible({ timeout: 4000 }).catch(() => false);
        await snap(page, w, 'D4-empty-prompt');
        if (prompt) await page.getByRole('button', { name: '계속 풀기' }).click();
        rec(w, 'D4-submit-click-cancel', prompt ? 'pass' : 'info', { emptyPromptShown: prompt, urlAfter: page.url().replace(BASE, ''), note: '제출 확정 안 함(쓰기 1건 규칙)', ...drain(log) });
      }
    }
  } catch (e) { rec(w, 'D-challenge', 'fail', { err: String(e).slice(0, 200), ...drain(log) }); }

  // E 로그아웃
  try {
    await openMenu();
    await item('로그아웃').click();
    await page.waitForLoadState('networkidle').catch(() => {});
    const loggedOut = await page.getByRole('link', { name: /로그인/ }).first().isVisible().catch(() => false);
    rec(w, 'E-logout', loggedOut ? 'pass' : 'info', { url: page.url().replace(BASE, ''), ...drain(log) });
  } catch (e) { rec(w, 'E-logout', 'fail', { err: String(e).slice(0, 200) }); }
  await ctx.close();
}

const browser = await chromium.launch({ headless: true });
for (const w of (process.env.WIDTHS || '1440,390').split(',').map(Number)) await run(browser, w);
await browser.close();
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
