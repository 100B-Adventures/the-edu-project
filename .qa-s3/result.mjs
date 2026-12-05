import { chromium } from '@playwright/test';
const B='http://localhost:3417'; const b = await chromium.launch({ headless: true });
const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); page.setDefaultTimeout(60000);
const bad=[]; page.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url().slice(0,100))});
page.on('console',m=>{if(m.type()==='error')bad.push('CON '+m.text().slice(0,120))});
await page.goto(B+'/login',{waitUntil:'networkidle'}); await page.waitForTimeout(1500);
await page.getByTestId('login-email-input').fill(process.env.MVPH_STUDENT_EMAIL);
await page.getByTestId('login-password-input').fill(process.env.MVPH_PASSWORD);
await page.getByTestId('login-submit-button').click(); await page.waitForURL(u=>!u.pathname.startsWith('/login'),{timeout:90000});
for (const path of ['/open-challenge/4771/result','/open-challenge/4771']) {
  const t0=Date.now(); await page.goto(B+path,{waitUntil:'networkidle'});
  for (let i=0;i<30;i++){ await page.waitForTimeout(1000); if(await page.locator('[class*=animate-pulse], [data-testid*=skeleton]').count()===0) break; }
  await page.waitForTimeout(1000);
  console.log(path,'->',page.url().replace(B,''),'settledMs',Date.now()-t0,'skeletons',await page.locator('[class*=animate-pulse]').count());
  console.log((await page.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,260));
  await page.screenshot({path:'.qa-s3/out2/1440-D6-'+path.replace(/\//g,'_')+'.png'});
}
console.log('BAD',JSON.stringify(bad));
await b.close();
