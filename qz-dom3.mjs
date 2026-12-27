import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const text = process.argv.slice(2).join(' ') || '归舟来了。';
const raw = JSON.parse(readFileSync('/root/qzone-cookie.json', 'utf8'));
const pairs = raw.data.cookies.split(';').map(s => {
  const i = s.indexOf('=');
  return i > 0 ? { name: s.slice(0, i).trim(), value: s.slice(i + 1).trim() } : null;
}).filter(Boolean);
const uin = ((pairs.find(c => c.name === 'p_uin' || c.name === 'uin') || {}).value || '').replace(/\D/g, '');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

let armed = false;
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
try {
  const context = await browser.newContext({ userAgent: UA, viewport: { width: 1280, height: 900 } });
  await context.addCookies(pairs.map(c => ({ name: c.name, value: c.value, domain: '.qq.com', path: '/' })));
  const page = await context.newPage();
  page.on('pageerror', e => console.log('PAGEERR', String(e.message).slice(0, 150)));
  page.on('request', r => { if (!armed) return; const u = r.url(); if (/beacon|telemetry|\.(png|jpg|gif|css|woff)/i.test(u)) return; console.log('REQ', r.method(), u.slice(0, 120)); });
  page.on('response', r => { if (!armed) return; const u = r.url(); if (/beacon|telemetry/i.test(u)) return; console.log('RSP', r.status(), u.slice(0, 100)); });
  await page.goto(`https://user.qzone.qq.com/${uin}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#qz_poster_editor_v4_container', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.click('#qz_poster_editor_v4_container');
  await page.waitForTimeout(1500);
  await page.keyboard.type(text, { delay: 25 });
  await page.waitForTimeout(800);
  armed = true;
  await page.evaluate(() => { const a = document.querySelector('a.btn-post'); if (a) a.click(); });
  await page.waitForTimeout(8000);
  const msg = await page.evaluate(() => {
    const els = [...document.querySelectorAll('[class*=msgbox], [class*=qzs-], .qz-msgbox, .msgbox')];
    return els.slice(0, 5).map(e => String(e.className).slice(0, 40) + ' :: ' + e.innerText.replace(/\s+/g, ' ').slice(0, 60));
  });
  console.log('MSG', JSON.stringify(msg).slice(0, 300));
  const st = await page.evaluate(() => {
    const c = document.querySelector('#qz_poster_editor_v4_container');
    return (c ? c.innerText.replace(/\s+/g, ' ').slice(0, 60) : 'gone') + ' || still=' + document.body.innerText.includes('归舟来了');
  });
  console.log('state', st);
} catch (e) {
  console.log('ERR', String(e.message).slice(0, 200));
} finally {
  await browser.close();
}
