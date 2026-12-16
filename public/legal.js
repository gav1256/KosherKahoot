'use strict';
// Terms and privacy pages: the shared top bar above the static text. The page has a
// Hebrew and an English version; the main language's version comes first, and the
// other one only if it is the second language. Yiddish readers get the Hebrew text
// and French readers the English text, with a note in their language.
(() => {
  const { top, L, esc } = window.Site;
  document.getElementById('page').innerHTML = top();
  const he = document.querySelector('.legal section[lang="he"]'), en = document.querySelector('.legal section[lang="en"]');
  if (!he || !en) return;
  const base = lang => (lang === 'yi' ? 'he' : lang === 'fr' ? 'en' : lang);
  const first = base(L.primary), second = L.secondary ? base(L.secondary) : null;
  const main = first === 'he' ? he : en, other = first === 'he' ? en : he;
  main.parentElement.prepend(main);
  other.hidden = !second || second === first;
  if (L.primary === 'yi' || L.primary === 'fr') {
    const note = L.primary === 'yi' ? L.YI['הנוסח המחייב הוא העברי.'] : L.FR['The binding text is the English one.'];
    main.querySelector('h1')?.insertAdjacentHTML('afterend', `<p class="legal-note" lang="${L.primary}" dir="${L.dir(L.primary)}">${esc(note)}</p>`);
  }
})();
