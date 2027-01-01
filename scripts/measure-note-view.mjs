// 노트 상세: 시안 3.1.9 note-view 와 앱을 같은 폭에서 재어 표로 낸다(회장 12-10 20:30).
// 사용: node scripts/measure-note-view.mjs proto|app <폭> > out.json   (app 은 E2E_BASE_URL, MVPH_* 환경, NOTE_PATH)
import { chromium } from '@playwright/test';
import path from 'node:path';

const [, , mode, widthArg] = process.argv;
const width = Number(widthArg);
const PROTO =
  process.env.PROTO_DIR ||
  '/mnt/hdd/d-edu/docs/design/prototypes/mvp-h-next-오독공-앱화면-v3.1.9-gpt-codex-20261127-0454/screens';

const SEL = {
  proto: {
    topTitle: '.topbar .t', topSub: '.topbar .s', h1: '.meta h1', meta: '.meta small', chip: '.meta .chip',
    paper: '.paper', paperImg: '.paper img', navItem: '.side nav a:not(.on)', navOn: '.side nav a.on', navIcon: '.side nav a svg',
    fabIcon: '.fab button i', fabLabel: '.fab button span', fabBadge: '.fab .badge', acts: '.acts', actBtn: '.acts .btn',
  },
  app: {
    topTitle: '[data-testid=odok-top-bar] h1', topSub: '[data-testid=shell-sub]', h1: '[data-testid=note-view-stage] h1',
    meta: '[data-testid=note-meta]', chip: '[data-testid=note-pin-chip], [data-testid=note-pin-head]', paper: '[data-testid=note-page-image]',
    paperImg: '[data-testid=note-page-image]', navItem: '[data-testid=odok-sidebar] nav a:not([aria-current=page])',
    navOn: '[data-testid=odok-sidebar] nav a[aria-current=page]', navIcon: '[data-testid=odok-sidebar] nav a svg',
    fabIcon: '[data-testid=note-open-materials] > span', fabLabel: '[data-testid=note-open-materials] > span:last-child',
    fabBadge: '[data-testid=note-open-materials] b', acts: '[data-testid=note-action-bar]', actBtn: '[data-testid=note-action-bar] button',
  },
};

const read = (selector) => {
  const el = document.querySelector(selector);
  if (!el) return null;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
    fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: cs.color, lineHeight: cs.lineHeight,
    letterSpacing: cs.letterSpacing, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow,
    border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`, bg: cs.backgroundColor,
  };
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width, height: 900 } });
const page = await context.newPage();
if (mode === 'proto') {
  await page.goto('file://' + path.join(PROTO, 'note-view.html') + '#pins=open', { waitUntil: 'load' });
} else {
  const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:3231';
  await page.goto(base + '/login?email=1', { waitUntil: 'networkidle' });
  await page.getByTestId('login-email-input').waitFor({ timeout: 240000 });
  await page.getByTestId('login-email-input').fill(process.env.MVPH_STUDENT_EMAIL);
  await page.getByTestId('login-password-input').fill(process.env.MVPH_PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 180000 }), page.keyboard.press('Enter')]);
  await page.goto(base + (process.env.NOTE_PATH || '/dashboard/student/unit-notes/1665?pageId=4644'), { waitUntil: 'networkidle' });
  await page.getByTestId('note-view-stage').waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
}
await page.waitForTimeout(500);
const out = {};
for (const [name, selector] of Object.entries(SEL[mode])) out[name] = await page.evaluate(read, selector);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
console.log(JSON.stringify({ mode, width, out }, null, 1));
await browser.close();
