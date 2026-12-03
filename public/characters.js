'use strict';

// Original rounded party animals. Only bounded presentation choices enter SVG;
// names, provider identifiers and arbitrary text are never interpolated.
(() => {
  const species = ['bear','rabbit','cat','fox','penguin','sheep'];
  const coats = ['#c99467','#f1dfc8','#e8b36b','#e89761','#526d91','#eee5d7','#b4a1db','#adc9da','#96b4c5','#d78e8b','#518c8d','#ddd3eb'];
  const costumes = {en:['Greek soldier','Chashmonaim'],he:['חייל יווני','חשמונאים']};
  const speciesLabels = {en:['Bear','Rabbit','Cat','Fox','Penguin','Sheep'],he:['\u05d3\u05d5\u05d1','\u05d0\u05e8\u05e0\u05d1','\u05d7\u05ea\u05d5\u05dc','\u05e9\u05d5\u05e2\u05dc','\u05e4\u05d9\u05e0\u05d2\u05d5\u05d5\u05d9\u05df','\u05db\u05d1\u05e9\u05d4']};
  const validId = id => Number.isInteger(id) && id >= 0 && id < 24;
  function describe(id,language='en') {
    const lang=language==='he'?'he':'en';
    if(!validId(id))return {id:null,code:null,species:null,label:lang==='he'?'\u05d1\u05d7\u05d9\u05e8\u05ea \u05d7\u05d9\u05d4':'Choose your animal'};
    const name=speciesLabels[lang][id%6],variant=Math.floor(id/12),costumeLabel=costumes[lang][variant];
    return {id,code:id+1,species:name,costume:variant===0?'greek':'chashmonai',costumeLabel,label:name+' - '+costumeLabel+' - '+(id+1)};
  }
  function pendingHTML() {
    return '<span class="party-character character-pending reaction-idle" data-avatar="" data-animal="pending" aria-hidden="true"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body"><circle cx="80" cy="99" r="49" fill="#f0edf4" stroke="#c9bfd7" stroke-width="3" stroke-dasharray="5 7"/><g fill="#d7cfdf"><ellipse cx="80" cy="117" rx="20" ry="16"/><ellipse cx="57" cy="96" rx="8" ry="10" transform="rotate(-20 57 96)"/><ellipse cx="73" cy="87" rx="8" ry="10"/><ellipse cx="91" cy="87" rx="8" ry="10"/><ellipse cx="106" cy="97" rx="8" ry="10" transform="rotate(20 106 97)"/></g><path d="M74 110q0-11 9-11 10 0 10 8 0 6-8 10v5" fill="none" stroke="#9885ac" stroke-width="4" stroke-linecap="round"/><circle cx="85" cy="132" r="2.5" fill="#9885ac"/></g></svg></span>';
  }
  function candleCount(value) { return typeof value==='number'&&Number.isFinite(value)?Math.min(8,Math.max(0,Math.trunc(value))):0; }
  function menorahArt(count) {
    const candle=(x,shamash,index)=>{
      const lit=shamash?count>0:index<count,y=shamash?24:42;
      return `<g class="${shamash?'menorah-shamash':'menorah-candle'}${lit?' is-lit':''}"><rect x="${x-4}" y="${y}" width="8" height="24" rx="2" fill="${lit?'#fffef3':'#e2ebf8'}" stroke="#527ab2" stroke-width="1.5"/><g class="menorah-flame" opacity="${lit?1:0}"><path d="M${x} ${y-19}q-9 11-5 16 5 6 10 0 4-5-5-16Z" fill="#e7ad32"/><path d="M${x} ${y-11}q-4 5-2 8 2 3 4 0 2-3-2-8Z" fill="#fff1a0"/></g></g>`;
    };
    const positions=[20,38,56,74,106,124,142,160];
    return `<g class="menorah-frame" fill="none" stroke="#376ba7" stroke-width="4" stroke-linecap="round">${positions.map(x=>`<path d="M90 87Q${x} 87 ${x} 66"/>`).join('')}<path d="M90 49v48M62 98h56"/></g>${positions.map((x,index)=>candle(x,false,index)).join('')}${candle(90,true,0)}`;
  }
  function menorah(streak=0) {
    const count=candleCount(streak);
    return `<svg class="party-menorah${count===8?' has-festival-streak':''}" viewBox="0 0 180 104" focusable="false" aria-hidden="true">${menorahArt(count)}</svg>`;
  }
  function costumeArt(variant) {
    const tunic='<path d="M57 108q23 9 46 0l9 49q-32 15-64 0Z" fill="#fbfdff" stroke="#5c84b8" stroke-width="2.5"/><path d="m64 112 5 45m27-45-5 45" fill="none" stroke="#d9e9fa" stroke-width="7"/><path d="M52 137q28 8 56 0v9q-28 9-56 0Z" fill="#3e6eac"/>';
    if(variant===0)return {
      tunic:`<g class="costume-tunic">${tunic}<circle cx="80" cy="143" r="5" fill="#cba56d"/></g>`,
      head:'<g class="costume-helmet"><path d="M51 44q0-23 29-23t29 23v7q-29-11-58 0Z" fill="#c6d5e2" stroke="#8c7866" stroke-width="2.4"/><path d="M56 43q24-8 48 0" fill="none" stroke="#c4a16b" stroke-width="7" stroke-linecap="round"/><path d="M72 24q-3-18 8-19 11 1 8 19" fill="#4c76ac" stroke="#365f96" stroke-width="2"/><path d="M77 9v13m6-12v12" fill="none" stroke="#9fc0e1" stroke-width="2"/><path d="m51 47-3 13m61-13 3 13" stroke="#c4a16b" stroke-width="7" stroke-linecap="round"/></g>',
      shield:'<g class="costume-shield"><circle cx="119" cy="139" r="18" fill="#d7e3ec" stroke="#b68e55" stroke-width="4"/><circle cx="119" cy="139" r="11" fill="#537fb4"/><path d="m115 133 8 6-8 6" fill="none" stroke="#fff2cf" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>'
    };
    return {
      tunic:`<g class="costume-tunic">${tunic}<path d="m76 139 4 4 4-4m-8 8 4-4 4 4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></g>`,
      head:'<g class="costume-headband"><path d="M43 47q37-14 74 0v10q-37-13-74 0Z" fill="#f7fbff" stroke="#5c84b8" stroke-width="2"/><path d="M45 50q35-11 70 0" fill="none" stroke="#3e70ae" stroke-width="3"/><path d="m113 52 13 6-4 15-10-14Z" fill="#e4effb" stroke="#5c84b8" stroke-width="2"/><path d="m117 56 12-1 5 13-13-4Z" fill="#3e70ae"/></g>',
      shield:'<g class="costume-shield"><path d="M105 121q14-6 28 0v19q0 16-14 21-14-5-14-21Z" fill="#fbfdff" stroke="#4b77b1" stroke-width="3"/><path d="M119 129v22m-9-17q0 11 9 11 9 0 9-11m-14-4q0 8 5 8 5 0 5-8" fill="none" stroke="#4b77b1" stroke-width="2.5" stroke-linecap="round"/></g>'
    };
  }

  const knownReactions = new Set(['idle','fast','happy','sad','wrong']);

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
    if(!validId(avatarInteger))return pendingHTML();
    const avatar=avatarInteger;const base=avatar%12;const variant=Math.floor(avatar/12);
    const mood = knownReactions.has(reaction) ? reaction : 'idle';
    const count=candleCount(streak),hot=count>0;
    const kind = species[base % species.length];
    const fur = coats[base];
    const art = animalArt(kind,fur,base >= 6);
    const costume=costumeArt(variant),costumeName=variant===0?'greek':'chashmonai';
    return `<span class="party-character costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body">${art.tail}<g class="character-feet" fill="${art.paws}"><ellipse cx="59" cy="171" rx="17" ry="9"/><ellipse cx="101" cy="171" rx="17" ry="9"/></g>${art.body}${costume.tunic}<g class="character-arm character-arm-left">${art.armLeft}</g><g class="character-arm character-arm-right">${art.armRight}${costume.shield}</g><g class="character-head">${art.ears}<ellipse cx="80" cy="73" rx="43" ry="38" fill="${fur}"/>${art.mask}${art.muzzle}<ellipse cx="63" cy="72" rx="4" ry="5" fill="#433a49"/><ellipse cx="97" cy="72" rx="4" ry="5" fill="#433a49"/><circle cx="64" cy="70.7" r="1.3" fill="#fffdf6"/><circle cx="98" cy="70.7" r="1.3" fill="#fffdf6"/><ellipse cx="49" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/><ellipse cx="111" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/>${art.whiskers}<path class="character-mouth-neutral" d="M70 93q5 5 10 0 5 5 10 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/><path class="character-mouth-happy" d="M69 92q11 12 22 0" fill="none" stroke="#856473" stroke-width="2.8" stroke-linecap="round"/><path class="character-mouth-sad" d="M71 99q9-7 18 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/>${costume.head}</g></g><g class="character-excitement" fill="#e7b74b"><path d="m130 48 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM23 29l2-6 3 6 6 2-6 3-3 6-2-6-6-3Z"/><path d="M127 75h10M132 70v10" fill="none" stroke="#698cbc" stroke-width="3" stroke-linecap="round"/></g>${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${menorahArt(count)}</g>`:''}</svg></span>`;
  }
  globalThis.PartyCharacters = Object.freeze({html,describe,menorah});
})();
