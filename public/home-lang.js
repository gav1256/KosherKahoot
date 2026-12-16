'use strict';
// On the Hebrew home page (/): someone who picked another language before goes to
// that language's home page (/en, /yi or /fr). Search engines keep no choice, so
// they always read the Hebrew page here.
(() => {
  let chosen = null; try { chosen = localStorage.getItem('partyline.player.language'); } catch { /* optional */ }
  if (['en', 'yi', 'fr'].includes(chosen)) location.replace(`/${chosen}${location.search}${location.hash}`);
})();
