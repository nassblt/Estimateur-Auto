// Vérification réelle des marchés : lance l'app, génère l'adresse de recherche de chaque marché, puis lit la page.
import { chromium } from 'playwright';
import fs from 'fs';
const VEH = { make: 'Peugeot', model: '308', year: '2019', km: '60000', power: '130', energy: 'Essence', gearbox: 'Manuelle' };
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage();
await p.goto('file://' + new URL('../index.html', import.meta.url).pathname, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('#view .card', { timeout: 30000 }).catch(() => {});
const nd = await p.$('[data-act="new-dossier-now"]'); if (nd) await nd.click();
for (const [k, v] of Object.entries(VEH)) {
  const sel = { make: '#f-v-make', model: '#f-v-model', year: '#f-v-year', km: '#f-v-km', power: '#f-v-power', energy: '#f-v-energy', gearbox: '#f-v-gearbox' }[k];
  if (sel && await p.$(sel)) { if (k === 'energy' || k === 'gearbox') await p.selectOption(sel, v).catch(() => {}); else await p.fill(sel, v); }
}
const jobs = await p.evaluate(() => {
  const q = window.__est.apQuery();
  return window.__est.SOURCES.filter(s => !s.ext).map(s => { let u = ''; try { u = s.relay(q)[0].url; } catch (e) { u = 'ERREUR ' + e.message; } return { id: s.id, short: s.short, url: u }; });
});
await b.close();
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const rows = [];
for (const j of jobs) {
  if (!/^https:\/\//.test(j.url)) { rows.push({ ...j, statut: 'adresse invalide', detail: j.url }); continue; }
  try {
    const r = await fetch(j.url, { headers: { 'User-Agent': UA, 'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'fr-FR,fr;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
    const t = await r.text();
    const prix = (t.match(/\d[\d\s.,']*\s?(€|EUR)/g) || []).length;
    const km = (t.match(/\d[\d\s.,']*\s?km\b/gi) || []).length;
    const annees = (t.match(/\b(19[89]\d|20[0-2]\d)\b/g) || []).length;
    const marque = new RegExp(VEH.make, 'i').test(t) ? 'oui' : 'non';
    let statut;
    if (r.status === 403 || r.status === 429 || /captcha|datadome|Just a moment|Access Denied/i.test(t.slice(0, 5000))) statut = 'bloqué';
    else if (!r.ok) statut = 'erreur HTTP ' + r.status;
    else if (prix >= 3 && km >= 3) statut = 'OK';
    else if (prix >= 1 || km >= 1) statut = 'partiel (lecture par script à vérifier)';
    else statut = 'vide (pas d\'annonces lisibles)';
    rows.push({ ...j, statut, detail: `HTTP ${r.status}, ${prix} prix, ${km} km, ${annees} années, marque trouvée : ${marque}` });
  } catch (e) { rows.push({ ...j, statut: 'erreur réseau', detail: String(e.message || e).slice(0, 120) }); }
}
const date = new Date().toISOString().slice(0, 16).replace('T', ' ');
let md = `# Vérification des marchés (${date} UTC)\n\nVéhicule test : Peugeot 308 2019, 60 000 km, essence, manuelle.\n\n| Marché | Statut | Détail | Adresse testée |\n|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.short} | ${r.statut} | ${r.detail} | ${r.url.slice(0, 120)} |\n`;
fs.mkdirSync('../reports', { recursive: true });
fs.writeFileSync('../reports/verification.md', md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(md);
