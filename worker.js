/* Relais personnel Estimateur Auto — Cloudflare Worker (gratuit : 100 000 requêtes/jour).
   1) Remplacez CLE_SECRETE par un mot de passe de votre choix (le même dans l'application).
   2) Déployez (Workers & Pages > Create > Hello World > Edit code > collez > Deploy). */

const HOTES = [
  /^www\.autoscout24\.(fr|de|es|it|nl|at|lu|com|ch)$/,
  /^www\.2dehands\.be$/,
  /^www\.2ememain\.be$/,
  /^www\.marktplaats\.nl$/,
  /^www\.standvirtual\.com$/,
  /^www\.gaspedaal\.nl$/,
  /^www\.autotrack\.nl$/,
  /^www\.willhaben\.at$/,
  /^www\.subito\.it$/,
  /^www\.carzone\.ie$/,
  /^www\.otomoto\.pl$/,
  /^www\.autovit\.ro$/,
  /^www\.finn\.no$/,
  /^www\.autotrader\.nl$/,
  /^www\.aramisauto\.com$/,
  /^www\.largus\.fr$/,
  /^www\.capcar\.fr$/,
  /^www\.carvivo\.fr$/,
  /^www\.autosphere\.fr$/,
  /^www\.reezocar\.com$/,
  /^www\.carizy\.com$/,
  /^www\.wandaloo\.com$/,
  /^occasion\.largus\.fr$/,
  /^www\.topannonces\.fr$/,
  /^www\.vivastreet\.com$/,
  /^www\.autocadre\.com$/,
  /^www\.annonces-automobile\.com$/,
  /^www\.paruvendu\.fr$/,
  /^www\.autohero\.com$/,
  /^www\.truckscout24\.(fr|de|com)$/,
];
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Expose-Headers": "x-relay" };

export default {
  async fetch(req, env) {
    try { return await traiter(req, env); } catch (e) { return new Response("erreur interne", { status: 500, headers: CORS }); }
  },
};

async function traiter(req, env) {
    {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const u = new URL(req.url);
    if (!env.RELAY_KEY || u.searchParams.get("k") !== env.RELAY_KEY) return new Response("cle", { status: 401, headers: CORS });
    if (u.pathname === "/plaque") return await plaque(u, env);
    let cible;
    try { cible = new URL(u.searchParams.get("url")); } catch (e) { return new Response("url", { status: 400, headers: CORS }); }
    if (cible.protocol !== "https:" || !HOTES.some((r) => r.test(cible.hostname)))
      return new Response("hote", { status: 403, headers: { ...CORS, "x-relay": "1" } });
    let r;
    try { r = await fetch(cible.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
        "Accept": "text/html,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
      },
      cf: { cacheTtl: 600, cacheEverything: true },
    }); } catch (e) { return new Response("erreur", { status: 502, headers: CORS }); }
    const h = new Headers(CORS);
    h.set("Content-Type", r.headers.get("content-type") || "text/plain");
    return new Response(r.body, { status: r.status, headers: h });
    }
}

/* Recherche d'une plaque française (API payante) : la clé reste dans le relais, jamais dans l'application. */
async function plaque(u, env) {
  const json = (o, status) => { const h = new Headers(CORS); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(o), { status, headers: h }); };
  if (!env.PLAQUE_TOKEN) return json({ erreur: "service plaque non activé" }, 503);
  const immat = (u.searchParams.get("immat") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z0-9]{5,9}$/.test(immat)) return json({ erreur: "plaque invalide" }, 400);
  const api = "https://api.apiplaqueimmatriculation.com/plaque?immatriculation=" + encodeURIComponent(immat) + "&token=" + encodeURIComponent(env.PLAQUE_TOKEN) + "&pays=FR";
  let r;
  try { r = await fetch(api, { method: "POST", headers: { Accept: "application/json" } }); } catch (e) { return json({ erreur: "api injoignable" }, 502); }
  const h = new Headers(CORS); h.set("Content-Type", "application/json");
  return new Response(await r.text(), { status: r.status, headers: h });
}
