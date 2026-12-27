import { readFileSync, writeFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync('/root/qzone-cookie.json', 'utf8'));
const cookieStr = raw.data.cookies;
const ck = {};
for (const p of cookieStr.split(';')) {
  const i = p.indexOf('=');
  if (i > 0) ck[p.slice(0, i).trim()] = p.slice(i + 1).trim();
}
function gtk(skey) {
  let h = 5381;
  for (let i = 0; i < skey.length; i++) h = (h + (h << 5) + skey.charCodeAt(i)) & 0x7fffffff;
  return h;
}

const text = process.argv.slice(2).join(' ') || '归舟来了。';
const uin = (ck.p_uin || ck.uin || '').replace(/\D/g, '');
const g = gtk(ck.p_skey || '');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const page = await fetch(`https://user.qzone.qq.com/${uin}`, { headers: { cookie: cookieStr, 'user-agent': UA } });
const html = await page.text();
writeFileSync('/root/qzone-page.html', html);
console.log('page', page.status, html.length, '| url', page.url);
console.log('token idx', html.indexOf('qzonetoken'), html.indexOf('shine0token'));
let qzonetoken = '';
const m = html.match(/shine0token\s*=\s*["']([^"']+)["']/);
if (m) qzonetoken = m[1];
console.log('token', qzonetoken ? qzonetoken.slice(0, 10) + '...' : 'none');

const body = new URLSearchParams({ syncedFlag: '1', format: 'json', content: text, con: text });
if (qzonetoken) body.set('qzonetoken', qzonetoken);

for (const base of [
  'https://user.qzone.qq.com/cgi-bin/emotion_cgi_publish_v6',
  'https://user.qzone.qq.com/proxy/domain/taotao.qzone.qq.com/cgi-bin/emotion_cgi_publish_v6',
]) {
  const res = await fetch(`${base}?g_tk=${g}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      cookie: cookieStr,
      'user-agent': UA,
      referer: `https://user.qzone.qq.com/${uin}`,
      origin: 'https://user.qzone.qq.com',
    },
    body: body.toString(),
  });
  const t = await res.text();
  console.log('POST', base.includes('proxy') ? 'proxy' : 'direct', res.status, t.length, t.slice(0, 200).replace(/\s+/g, ' '));
}
