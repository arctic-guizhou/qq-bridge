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
  page.on('request', r => { if (r.method() === 'POST' && !r.url().includes('beacon')) console.log('POSTREQ', r.url().slice(0, 130)); });
  await page.goto(`https://user.qzone.qq.com/${uin}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#qz_poster_editor_v4_container', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.click('#qz_poster_editor_v4_container');
  await page.waitForTimeout(1500);
  await page.keyboard.type(text, { delay: 25 });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const a = document.querySelector('a.btn-post');
    const w = Object.keys(window).filter(k => /post|mood|publish|shuoshuo/i.test(k)).slice(0, 15);
    return {
      html: a ? a.outerHTML.slice(0, 300) : 'no a.btn-post',
      onclick: a ? String(a.onclick).slice(0, 200) : '',
      w,
      rect: a ? JSON.stringify(a.getBoundingClientRect()) : '',
    };
  });
  console.log('HTML', info.html);
  console.log('ONCLICK', info.onclick);
  console.log('WIN', JSON.stringify(info.w).slice(0, 200));
  console.log('RECT', info.rect);
  await page.evaluate(() => { const a = document.querySelector('a.btn-post'); if (a) a.click(); });
  console.log('jsclicked');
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
