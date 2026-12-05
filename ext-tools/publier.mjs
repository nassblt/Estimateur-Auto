// Récupère auprès d'Addons Mozilla la dernière version signée et approuvée, puis met à jour ext-pub/.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const ID = '3146760';
const ISS = process.env.AMO_JWT_ISSUER, SEC = process.env.AMO_JWT_SECRET;
if (!ISS || !SEC) throw new Error('secrets AMO_JWT_ISSUER / AMO_JWT_SECRET manquants');
const b64 = (b) => Buffer.from(b).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const body = b64(JSON.stringify({ iss: ISS, iat: now, exp: now + 60, jti: randomBytes(8).toString('hex') }));
const sig = createHmac('sha256', SEC).update(head + '.' + body).digest('base64url');
const auth = { Authorization: 'JWT ' + head + '.' + body + '.' + sig };

const url = `https://addons.mozilla.org/api/v5/addons/addon/${ID}/versions/?page_size=50&filter=all_with_unlisted`;
let data = null, last = '';
for (let i = 1; i <= 5 && !data; i++) {
  const r = await fetch(url, { headers: auth });
  if (r.ok) data = await r.json();
  else { last = 'HTTP ' + r.status; console.log('tentative', i, last); await new Promise((res) => setTimeout(res, 20000 * i)); }
}
if (!data) throw new Error('liste des versions : ' + last);
const ok = (data.results || []).filter((v) => v.channel === 'unlisted' && v.file && v.file.status === 'public');
console.log('versions approuvées :', ok.map((v) => v.version).join(', ') || 'aucune');
if (!ok.length) process.exit(0);
ok.sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true }));
const best = ok[ok.length - 1];

const f = await fetch(best.file.url, { headers: auth, redirect: 'follow' });
if (!f.ok) throw new Error('téléchargement : HTTP ' + f.status);
mkdirSync('ext-pub', { recursive: true });
writeFileSync('ext-pub/estimateur-auto.xpi', Buffer.from(await f.arrayBuffer()));
writeFileSync('ext-pub/updates.json', JSON.stringify({ addons: { 'estimateur-auto@nassblt.github.io': { updates: [{ version: best.version, update_link: 'https://nassblt.github.io/Estimateur-Auto/ext-pub/estimateur-auto.xpi' }] } } }, null, 1) + '\n');
console.log('publié', best.version);
