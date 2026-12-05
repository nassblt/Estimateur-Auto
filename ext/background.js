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
var TAB_HOSTS = ["^www\\.leboncoin\\.fr$", "^www\\.lacentrale\\.fr$", "^www\\.leparking\\.fr$"];
function wantsTab(u) { try { var h = new URL(u).hostname; return TAB_HOSTS.some(function (r) { return new RegExp(r).test(h); }); } catch (e) { return false; } }
/* Ouvre la page dans un onglet (comme un vrai navigateur), attend son chargement, puis lit son contenu. */
function viaTab(url, send) {
  var done = false, tid = null, kill = null;
  function finish(res) { if (done) return; done = true; clearTimeout(kill); if (tid !== null) { try { chrome.tabs.remove(tid); } catch (e) { /* ignoré */ } } send(res); }
  kill = setTimeout(function () { finish({ ok: false, status: 0, error: 'onglet : délai dépassé' }); }, 55000);
  chrome.tabs.create({ url: url, active: false }, function (tab) {
    if (chrome.runtime.lastError || !tab) { finish({ ok: false, status: 0, error: 'onglet impossible' }); return; }
    tid = tab.id;
    var listener = function (id, info) {
      if (done || id !== tid || info.status !== 'complete') return;
      chrome.tabs.onUpdated.removeListener(listener);
      setTimeout(function () {
        chrome.tabs.sendMessage(tid, { type: 'grab' }, function (res) {
          if (chrome.runtime.lastError || !res) { finish({ ok: false, status: 0, error: 'page non lue' }); return; }
          finish({ ok: true, status: 200, text: res.html || '' });
        });
      }, 4000);
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}
function allowed(u) { try { var x = new URL(u); return x.protocol === 'https:' && HOSTS.some(function (h) { return new RegExp(h).test(x.hostname); }); } catch (e) { return false; } }
chrome.runtime.onMessage.addListener(function (m, sender, send) {
  if (!sender || !sender.url || !APP.test(sender.url) || !m) return;
  if (m.type === 'ping') { send({ ok: true, version: 2, hosts: HOSTS }); return; }
  if (m.type === 'fetch') {
    if (!allowed(m.url)) { send({ ok: false, status: 0, error: 'hote' }); return; }
    if (wantsTab(m.url)) { viaTab(m.url, send); return true; }
    var ctrl = new AbortController(), to = setTimeout(function () { ctrl.abort(); }, 60000);
    fetch(m.url, { credentials: 'include', redirect: 'follow', signal: ctrl.signal, headers: { 'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8' } })
      .then(function (r) { return r.text().then(function (t) { clearTimeout(to); send({ ok: true, status: r.status, text: t.slice(0, 4000000) }); }); })
      .catch(function (e) { clearTimeout(to); send({ ok: false, status: 0, error: String((e && e.name) || e) }); });
    return true;
  }
});
