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
  page.on('pageerror', e => console.log('PAGEERR', String(e.message).slice(0, 150)));
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 150)); });
  page.on('request', r => { if (r.method() === 'POST') console.log('POSTREQ', r.url().slice(0, 120)); });
  await page.goto(`https://user.qzone.qq.com/${uin}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#qz_poster_editor_v4_container', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.click('#qz_poster_editor_v4_container');
  await page.waitForTimeout(1500);
  await page.keyboard.type(text, { delay: 25 });
  await page.waitForTimeout(800);
  const dom = await page.evaluate(() => {
    const hits = [...document.querySelectorAll('a,button,span,div')].filter(e => e.children.length === 0 && /^发表$/.test((e.textContent || '').trim()));
    return hits.slice(0, 4).map(e => {
      const chain = [];
      let p = e.parentElement;
      for (let i = 0; i < 4 && p; i++) { chain.push(p.tagName + '.' + String(p.className).slice(0, 40)); p = p.parentElement; }
      return e.outerHTML.slice(0, 150) + ' << ' + chain.join(' < ');
    });
  });
  for (const l of dom) console.log('BTN', l.slice(0, 230));
  await page.locator('a,button,span,div').filter({ hasText: /^发表$/ }).first().click();
  console.log('clicked');
  await page.waitForTimeout(6000);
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
