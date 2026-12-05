'use strict';
/* Lit le contenu d'un onglet ouvert par l'extension (demandé par l'extension seulement). */
chrome.runtime.onMessage.addListener(function (m, sender, send) {
  if (!m || m.type !== 'grab') return;
  try { send({ html: document.documentElement.outerHTML.slice(0, 4000000) }); }
  catch (e) { send({ html: '' }); }
  return true;
});
