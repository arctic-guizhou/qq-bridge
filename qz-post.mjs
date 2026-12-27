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

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
try {
  const context = await browser.newContext({ userAgent: UA, viewport: { width: 1280, height: 900 } });
  await context.addCookies(pairs.map(c => ({ name: c.name, value: c.value, domain: '.qq.com', path: '/' })));
  const page = await context.newPage();
  await page.goto(`https://user.qzone.qq.com/${uin}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#qz_poster_editor_v4_container', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.click('#qz_poster_editor_v4_container');
  await page.waitForTimeout(1500);
  const active = await page.evaluate(() => { const a = document.activeElement; return a ? a.tagName + '#' + a.id + '.' + String(a.className).slice(0, 60) + ' ce=' + a.isContentEditable : 'none'; });
  console.log('active', active);
  await page.keyboard.type(text, { delay: 25 });
  await page.waitForTimeout(800);
  const shown = await page.evaluate(() => { const c = document.querySelector('#qz_poster_editor_v4_container'); return c ? c.innerText.replace(/\s+/g, ' ').slice(0, 80) : 'none'; });
  console.log('typed', shown);
  const btns = await page.evaluate(() => [...document.querySelectorAll('a,button,span,div')].filter(e => e.children.length === 0 && /发表/.test(e.textContent || '')).slice(0, 6).map(e => e.tagName + '.' + String(e.className).slice(0, 50) + '|' + e.textContent.trim().slice(0, 8)));
  console.log('btns', JSON.stringify(btns));
  if (btns.length) {
    await page.locator('a,button,span,div').filter({ hasText: /^发表$/ }).first().click();
    await page.waitForTimeout(5000);
    const after = await page.evaluate((t) => document.body.innerText.includes(t), text);
    console.log('after', after, '| title', await page.title());
  }
} catch (e) {
  console.log('ERR', String(e.message).slice(0, 200));
} finally {
  await browser.close();
}
