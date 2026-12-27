import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync('/root/qzone-cookie.json', 'utf8'));
const cookieStr = raw.data.cookies;
const pairs = cookieStr.split(';').map(s => {
  const i = s.indexOf('=');
  return i > 0 ? { name: s.slice(0, i).trim(), value: s.slice(i + 1).trim() } : null;
}).filter(Boolean);
const uin = ((pairs.find(c => c.name === 'p_uin' || c.name === 'uin') || {}).value || '').replace(/\D/g, '');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
const context = await browser.newContext({ userAgent: UA, viewport: { width: 1280, height: 900 } });
await context.addCookies(pairs.map(c => ({ name: c.name, value: c.value, domain: '.qq.com', path: '/' })));
const page = await context.newPage();
await page.goto(`https://user.qzone.qq.com/${uin}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(6000);
console.log('title', await page.title());
console.log('url', page.url());
const info = await page.evaluate(() => {
  const out = [];
  for (const e of document.querySelectorAll('textarea, [contenteditable="true"], iframe, input[type="file"]')) {
    out.push(e.tagName + ' #' + (e.id || '') + ' .' + String(e.className || '').slice(0, 60));
  }
  return out.slice(0, 30);
});
console.log(JSON.stringify(info));
const frames = page.frames().map(f => f.url());
console.log('frames', frames.slice(0, 10).join(' | ').slice(0, 500));
await browser.close();
