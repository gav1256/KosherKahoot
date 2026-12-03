'use strict';

// Original rounded party animals. Only bounded presentation choices enter SVG;
// names, provider identifiers and arbitrary text are never interpolated.
(() => {
  const species = ['bear','rabbit','cat','fox','penguin','sheep'];
  const coats = ['#c99467','#f1dfc8','#e8b36b','#e89761','#526d91','#eee5d7','#b4a1db','#adc9da','#96b4c5','#d78e8b','#518c8d','#ddd3eb'];
  const scarves = ['#e7858e','#8c9ed7','#76b9a3','#9d8dca','#e8b956','#8eb7ce','#8ebca7','#e5a173','#d88f9f','#8cb9cd','#c7a0cf','#d3b76d'];
  const caps = ['#476c95','#8a658f','#638373','#6c719d','#6b507f','#587d87'];
  const knownReactions = new Set(['idle','fast','happy','sad']);

  function animalArt(kind,fur,alternate) {
    const cream = '#fff3dc';
    let ears = '', mask = '', muzzle = '', whiskers = '', tail = '';
    let paws = fur;
    if (kind === 'bear') {
      ears = `<circle cx="47" cy="43" r="16" fill="${fur}"/><circle cx="113" cy="43" r="16" fill="${fur}"/><circle cx="47" cy="43" r="8" fill="#e8b6a3"/><circle cx="113" cy="43" r="8" fill="#e8b6a3"/>`;
      muzzle = `<ellipse cx="80" cy="86" rx="22" ry="16" fill="${cream}"/><ellipse cx="80" cy="80" rx="7" ry="5" fill="#51404b"/>`;
      tail = `<circle cx="115" cy="143" r="13" fill="${fur}"/>`;
    } else if (kind === 'rabbit') {
      ears = `<ellipse cx="59" cy="29" rx="13" ry="28" transform="rotate(-12 59 29)" fill="${fur}"/><ellipse cx="101" cy="29" rx="13" ry="28" transform="rotate(12 101 29)" fill="${fur}"/><ellipse cx="59" cy="28" rx="6" ry="20" transform="rotate(-12 59 28)" fill="#e9b4bc"/><ellipse cx="101" cy="28" rx="6" ry="20" transform="rotate(12 101 28)" fill="#e9b4bc"/>`;
      muzzle = `<ellipse cx="70" cy="87" rx="13" ry="12" fill="${cream}"/><ellipse cx="90" cy="87" rx="13" ry="12" fill="${cream}"/><path d="M74 80q6-5 12 0l-6 7Z" fill="#ca8c9b"/>`;
      whiskers = '<path d="m45 84-17-4m17 11-18 2m88-9 17-4m-17 11 18 2" fill="none" stroke="#a49794" stroke-width="2" stroke-linecap="round"/>';
      tail = `<circle cx="116" cy="147" r="15" fill="${cream}"/>`;
    } else if (kind === 'cat') {
      ears = `<path d="M42 65 38 25q0-8 8-3l23 22m22 0 23-22q8-5 8 3l-4 40Z" fill="${fur}"/><path d="m46 47-2-15 15 13m42 0 15-13-2 15" fill="none" stroke="#dfb0aa" stroke-width="7" stroke-linecap="round"/>`;
      mask = `<path d="m65 44 5 13m10-16v14m15-11-5 13" fill="none" stroke="${alternate ? '#7898ad' : '#ca9858'}" stroke-width="5" stroke-linecap="round"/>`;
      muzzle = `<ellipse cx="71" cy="88" rx="12" ry="10" fill="${cream}"/><ellipse cx="89" cy="88" rx="12" ry="10" fill="${cream}"/><path d="M75 80h10l-5 7Z" fill="#b77f88"/>`;
      whiskers = '<path d="m47 84-19-4m19 11-21 3m87-10 19-4m-19 11 21 3" fill="none" stroke="#7e7887" stroke-width="2" stroke-linecap="round"/>';
      tail = `<path d="M109 151q39 5 25-33" fill="none" stroke="${fur}" stroke-width="16" stroke-linecap="round"/>`;
    } else if (kind === 'fox') {
      ears = `<path d="M40 67 35 21q-1-8 7-3l30 27m16 0 30-27q8-5 7 3l-5 46Z" fill="${fur}"/><path d="m43 49-2-20 17 17m44 0 17-17-2 20" fill="none" stroke="${cream}" stroke-width="8" stroke-linecap="round"/>`;
      mask = `<path d="M39 71q19 3 41 18 22-15 41-18-3 37-41 38Q42 108 39 71Z" fill="${cream}"/>`;
      muzzle = '<ellipse cx="80" cy="85" rx="7" ry="5" fill="#59434e"/>';
      paws = alternate ? '#a56d75' : '#ad744f';
      tail = `<path d="M111 154q43-3 36-42-26 1-42 31Z" fill="${fur}"/><path d="M133 119q7-5 14-7 3 17-3 25l-8-6-7 4Z" fill="${cream}"/>`;
    } else if (kind === 'penguin') {
      mask = `<path d="M45 76q-3-35 21-29l14 13 14-13q24-6 21 29-1 31-35 31T45 76Z" fill="${cream}"/>`;
      muzzle = '<path d="M69 82q11-8 22 0l-11 12Z" fill="#e9af58"/>';
      paws = '#e7ae5e';
    } else {
      ears = `<ellipse cx="39" cy="74" rx="15" ry="10" transform="rotate(20 39 74)" fill="${alternate ? '#ad98b9' : '#c8aa8e'}"/><ellipse cx="121" cy="74" rx="15" ry="10" transform="rotate(-20 121 74)" fill="${alternate ? '#ad98b9' : '#c8aa8e'}"/>`;
      mask = `<ellipse cx="80" cy="79" rx="30" ry="28" fill="${alternate ? '#b7a2c6' : '#d4b99b'}"/><g fill="${fur}"><circle cx="47" cy="53" r="13"/><circle cx="59" cy="40" r="14"/><circle cx="80" cy="35" r="15"/><circle cx="101" cy="40" r="14"/><circle cx="113" cy="53" r="13"/></g>`;
      muzzle = `<ellipse cx="80" cy="90" rx="19" ry="12" fill="${cream}"/><path d="M75 82q5-3 10 0l-5 5Z" fill="#867080"/>`;
      paws = alternate ? '#a08cac' : '#b7997d';
      tail = `<circle cx="117" cy="146" r="13" fill="${fur}"/>`;
    }
    const body = kind === 'sheep'
      ? `<g fill="${fur}"><ellipse cx="80" cy="134" rx="39" ry="36"/><circle cx="49" cy="120" r="14"/><circle cx="45" cy="140" r="14"/><circle cx="57" cy="159" r="14"/><circle cx="80" cy="164" r="14"/><circle cx="103" cy="159" r="14"/><circle cx="115" cy="140" r="14"/><circle cx="111" cy="120" r="14"/></g>`
      : `<ellipse cx="80" cy="134" rx="39" ry="38" fill="${fur}"/><ellipse cx="80" cy="140" rx="25" ry="27" fill="${cream}" opacity=".92"/>`;
    const armLeft = kind === 'penguin'
      ? `<path d="M55 113q-21 1-21 31 15 2 25-16Z" fill="${fur}"/>`
      : `<ellipse cx="46" cy="128" rx="12" ry="20" transform="rotate(24 46 128)" fill="${fur}"/><ellipse cx="43" cy="136" rx="6" ry="8" fill="${cream}" opacity=".7"/>`;
    const armRight = kind === 'penguin'
      ? `<path d="M105 113q21 1 21 31-15 2-25-16Z" fill="${fur}"/>`
      : `<ellipse cx="114" cy="128" rx="12" ry="20" transform="rotate(-24 114 128)" fill="${fur}"/><ellipse cx="117" cy="136" rx="6" ry="8" fill="${cream}" opacity=".7"/>`;
    return {ears,mask,muzzle,whiskers,tail,body,armLeft,armRight,paws};
  }

  function html(avatarInteger,reaction='idle',streak=0) {
    const avatar = Number.isInteger(avatarInteger) && avatarInteger >= 0 && avatarInteger < 12 ? avatarInteger : 0;
    const mood = knownReactions.has(reaction) ? reaction : 'idle';
    const hot = typeof streak === 'number' && Number.isFinite(streak) && streak > 0;
    const kind = species[avatar % species.length];
    const fur = coats[avatar];
    const art = animalArt(kind,fur,avatar >= 6);
    const scarf = scarves[avatar];
    const cap = caps[avatar % caps.length];
    return `<span class="party-character reaction-${mood}${hot ? ' has-streak' : ''}" data-avatar="${avatar}" data-animal="${kind}" aria-hidden="true"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body">${art.tail}<g class="character-feet" fill="${art.paws}"><ellipse cx="59" cy="171" rx="17" ry="9"/><ellipse cx="101" cy="171" rx="17" ry="9"/></g>${art.body}<g class="character-arm character-arm-left">${art.armLeft}</g><g class="character-arm character-arm-right">${art.armRight}</g><g class="character-head">${art.ears}<ellipse cx="80" cy="73" rx="43" ry="38" fill="${fur}"/>${art.mask}${art.muzzle}<ellipse cx="63" cy="72" rx="4" ry="5" fill="#433a49"/><ellipse cx="97" cy="72" rx="4" ry="5" fill="#433a49"/><circle cx="64" cy="70.7" r="1.3" fill="#fffdf6"/><circle cx="98" cy="70.7" r="1.3" fill="#fffdf6"/><ellipse cx="49" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/><ellipse cx="111" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/>${art.whiskers}<path class="character-mouth-neutral" d="M70 93q5 5 10 0 5 5 10 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/><path class="character-mouth-happy" d="M69 92q11 12 22 0" fill="none" stroke="#856473" stroke-width="2.8" stroke-linecap="round"/><path class="character-mouth-sad" d="M71 99q9-7 18 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/><path d="M65 39q15-16 30 0l-3 7q-12-6-24 0Z" fill="${cap}"/><path d="M73 36q7-3 14 0" fill="none" stroke="#f7e1a9" stroke-width="1.7" stroke-linecap="round"/></g><path d="M52 106q28 13 56 0l1 10q-29 14-58 0Z" fill="${scarf}"/><path d="m99 115 10 1 2 21-14-5Z" fill="${scarf}"/><path d="m100 126 10 3" fill="none" stroke="#fff5df" stroke-width="2" stroke-linecap="round" opacity=".65"/></g><g class="character-excitement" fill="#efbe51"><path d="m130 48 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM23 29l2-6 3 6 6 2-6 3-3 6-2-6-6-3Z"/><path d="M127 75h10M132 70v10" fill="none" stroke="#df936b" stroke-width="3" stroke-linecap="round"/></g>${hot ? '<g transform="translate(119 3)"><g class="character-flame"><path d="M15 0q8 10 5 16 6-3 7-8 11 17 3 28Q17 48 5 36q-9-11 2-25-1 10 4 12Q4 11 15 0Z" fill="#f38b42"/><path d="M17 19q-4 7-1 10 4-2 5-6 8 12-1 16-11 4-10-7 0-5 7-13Z" fill="#ffe174"/></g></g>' : ''}</svg></span>`;
  }
  globalThis.PartyCharacters = Object.freeze({html});
})();
