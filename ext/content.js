'use strict';
/* Relais entre la page de l'application et l'extension (messages locaux uniquement). */
window.addEventListener('message', function (e) {
  if (e.source !== window || !e.data || !e.data.estimReq) return;
  var r = e.data.estimReq;
  if (r.type !== 'ping' && r.type !== 'fetch') return;
  chrome.runtime.sendMessage({ type: r.type, url: r.url }, function (res) {
    var err = chrome.runtime.lastError, out = err ? { ok: false, error: err.message } : (res || { ok: false, error: 'vide' });
    out.id = r.id; window.postMessage({ estimRes: out }, '*');
  });
});
window.postMessage({ estimRes: { id: 'hello', hello: true } }, '*');
