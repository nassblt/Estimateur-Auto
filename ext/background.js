'use strict';
/* Estimateur Auto : lit des pages d'annonces à la demande de l'application (et seulement d'elle), avec votre navigateur. */
var APP = /^https:\/\/nassblt\.github\.io\//;
var HOSTS = [
 "^www\\.autoscout24\\.fr$",
 "^www\\.leboncoin\\.fr$",
 "^www\\.lacentrale\\.fr$",
 "^www\\.leparking\\.fr$",
 "^www\\.paruvendu\\.fr$",
 "^www\\.capcar\\.fr$",
 "^www\\.annonces-automobile\\.com$"
];
function allowed(u) { try { var x = new URL(u); return x.protocol === 'https:' && HOSTS.some(function (h) { return new RegExp(h).test(x.hostname); }); } catch (e) { return false; } }
chrome.runtime.onMessage.addListener(function (m, sender, send) {
  if (!sender || !sender.url || !APP.test(sender.url) || !m) return;
  if (m.type === 'ping') { send({ ok: true, version: 1, hosts: HOSTS }); return; }
  if (m.type === 'fetch') {
    if (!allowed(m.url)) { send({ ok: false, status: 0, error: 'hote' }); return; }
    var ctrl = new AbortController(), to = setTimeout(function () { ctrl.abort(); }, 30000);
    fetch(m.url, { credentials: 'include', redirect: 'follow', signal: ctrl.signal, headers: { 'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8' } })
      .then(function (r) { return r.text().then(function (t) { clearTimeout(to); send({ ok: true, status: r.status, text: t.slice(0, 4000000) }); }); })
      .catch(function (e) { clearTimeout(to); send({ ok: false, status: 0, error: String((e && e.name) || e) }); });
    return true;
  }
});
