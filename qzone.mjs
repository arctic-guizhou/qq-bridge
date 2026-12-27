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
const ref = `https://user.qzone.qq.com/${uin}`;

const page = await fetch(ref, { headers: { cookie: cookieStr, 'user-agent': UA } });
const html = await page.text();
writeFileSync('/root/qzone-page.html', html);
const i0 = html.indexOf('qzonetoken');
console.log('CTX', i0 >= 0 ? html.slice(Math.max(0, i0 - 60), i0 + 200).replace(/\s+/g, ' ') : 'no qzonetoken');
const m = html.match(/try\{return\s*"(.*?)";/);
const qzonetoken = m ? m[1] : '';
console.log('token', qzonetoken ? qzonetoken.slice(0, 12) + '...' : 'none', 'len', qzonetoken.length);

const url = `https://user.qzone.qq.com/proxy/domain/taotao.qzone.qq.com/cgi-bin/emotion_cgi_publish_v6?qzonetoken=${encodeURIComponent(qzonetoken)}&g_tk=${g}`;
const body = new URLSearchParams({
  syn_tweet_verson: '1', paramstr: '1', pic_template: '', richtype: '', richval: '', special_url: '', subrichtype: '',
  who: '1', con: text, feedversion: '1', ver: '1', ugc_right: '1', to_sign: '0', hostuin: uin, code_version: '1',
  format: 'fs', qzreferrer: ref,
});
const res = await fetch(url, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookieStr, 'user-agent': UA, referer: ref, origin: 'https://user.qzone.qq.com' },
  body: body.toString(),
});
const t = await res.text();
writeFileSync('/root/qz-resp.html', t);
console.log('POST', res.status, t.length, t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
