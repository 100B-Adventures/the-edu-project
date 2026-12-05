import { chromium } from '@playwright/test';
const B='http://localhost:3417'; const b = await chromium.launch({ headless: true });
for (const w of [1440,390]) {
const page = await (await b.newContext({ viewport: { width: w, height: 844 } })).newPage(); page.setDefaultTimeout(60000);
await page.goto(B+'/login',{waitUntil:'networkidle'}); await page.waitForTimeout(1500);
await page.getByTestId('login-email-input').fill(process.env.MVPH_STUDENT_EMAIL);
await page.getByTestId('login-password-input').fill(process.env.MVPH_PASSWORD);
await page.getByTestId('login-submit-button').click(); await page.waitForURL(u=>!u.pathname.startsWith('/login'),{timeout:90000});
await page.goto(B+'/community/column',{waitUntil:'networkidle'});
if (w===1440) await page.getByRole('img',{name:'프로필 사진'}).first().click(); else await page.getByRole('button',{name:'햄버거 메뉴'}).click();
const it = w===1440? page.getByRole('menuitem',{name:'로그아웃',exact:true}) : page.getByRole('button',{name:'로그아웃',exact:true});
await it.click(); await page.waitForLoadState('networkidle').catch(()=>{}); await page.waitForTimeout(2000);
const login = await page.getByRole('link',{name:/^로그인$/}).first().isVisible().catch(()=>false);
const mi = await page.evaluate(async()=>{const r=await fetch('/api/v1/member/info');return r.status});
console.log(w,'url',page.url().replace(B,''),'loginLink',login,'member/info',mi);
}
await b.close();
