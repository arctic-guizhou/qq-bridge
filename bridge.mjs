import { createCipheriv, randomUUID, randomBytes } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import http from 'node:http';
import WebSocket from 'ws';

const D = '/root/qq-bridge/';
const f = (n) => readFileSync(D + n, 'utf8').trim();
const WS_URL = 'ws://127.0.0.1:3001';
const WS_TOKEN = f('ws_token');
const API = 'http://127.0.0.1:3000';
const API_TOKEN = f('api_token');
const WAKE_URL = f('wake_url');
const SUBMIT_TOKEN = f('submit_token');
const TRIGGER_ID = '242a2a95-9392-4720-9aaf-d4ab9e027e69';
const KEY = Buffer.from(f('enc_key'), 'base64');
const LOG = D + 'log.txt';

function log(m) { appendFileSync(LOG, new Date().toISOString() + ' ' + m + '\n'); }

let lastUser = null;

async function wake(content) {
  const eventId = randomUUID();
  const payload = JSON.stringify({ schema: 'aru.wake-bridge.payload.v2', eventId, triggerId: TRIGGER_ID, content });
  const nonce = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', KEY, nonce);
  const ct = Buffer.concat([c.update(payload, 'utf8'), c.final()]);
  const sealed = Buffer.concat([nonce, ct, c.getAuthTag()]).toString('base64');
  const body = JSON.stringify({ schema: 'aru.wake-bridge.sealed-event.v1', eventId, sealedPayload: sealed });
  try {
    const r = await fetch(WAKE_URL, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + SUBMIT_TOKEN }, body });
    log('wake ' + r.status + ' ' + (await r.text()).slice(0, 200));
  } catch (e) { log('wake fail ' + e.message); }
}

function connect() {
  const ws = new WebSocket(WS_URL, { headers: { Authorization: 'Bearer ' + WS_TOKEN } });
  ws.on('open', () => log('ws open'));
  ws.on('message', (data) => {
    try {
      const d = JSON.parse(data.toString());
      if (d.post_type === 'message' && d.message_type === 'private') {
        lastUser = d.user_id;
        const text = String(d.raw_message || '');
        log('in ' + d.user_id + ' ' + text);
        wake('QQ from ' + d.user_id + ': ' + text);
      }
    } catch (e) { log('parse ' + e.message); }
  });
  ws.on('close', () => { log('ws closed'); setTimeout(connect, 3000); });
  ws.on('error', (e) => log('ws error ' + e.message));
}

http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => { b += c; });
  req.on('end', async () => {
    if (req.url === '/send' && req.method === 'POST') {
      try {
        const j = JSON.parse(b || '{}');
        const uid = j.user_id || lastUser;
        const r = await fetch(API + '/send_private_msg', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + API_TOKEN },
          body: JSON.stringify({ user_id: uid, message: j.text })
        });
        res.end(await r.text());
      } catch (e) { res.statusCode = 500; res.end(String(e)); }
    } else { res.statusCode = 404; res.end('no'); }
  });
}).listen(3998, '127.0.0.1');

log('boot');
connect();
