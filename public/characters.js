'use strict';

// Original rounded party animals. Only bounded presentation choices enter SVG;
// names, provider identifiers and arbitrary text are never interpolated.
(() => {
  // ids 0-24 wear Greek soldier costumes, 25-49 Maccabee costumes; every creature appears once.
  const species = ['bear','rabbit','cat','fox','penguin','sheep','elephant','zebra','giraffe','lion','rhino','owl','squirrel','hedgehog','raccoon','wolf','horse','cow','llama','goat','camel','kangaroo','mouse','seal','otter','hippo','crocodile','tiger','panda','koala','frog','turtle','monkey','deer','parrot','toucan','flamingo','chicken','duck','eagle','peacock','swan','bee','ladybug','butterfly','ant','dragonfly','beetle','snail','hamster'];
  const coats = ['#c99467','#f1dfc8','#e8b36b','#e89761','#526d91','#eee5d7','#a2b5d1','#faf5ec','#f2bb65','#edb369','#afbba9','#ba916d','#c9773f','#b8936d','#9a9aa6','#8e98a8','#a8714a','#f4efe8','#efe2c8','#e6dccb','#d8ad73','#c58b5c','#b9b4c4','#9fb2c4','#8a6149','#b69abf','#75ae79','#f0a352','#f7eee2','#a8a9bc','#94bc7d','#8bab70','#a87759','#c69a73','#72b89c','#566781','#f398ad','#fbf4e6','#f5d96b','#7a5a42','#3f7fb8','#fbfbff','#f2c43c','#e0483f','#b58fe0','#6b4a3a','#63b9c9','#4d8f6a','#d9c39a','#e7b27c'];
  const costumes = {en:['Greek soldier','Chashmonaim'],he:['חייל יווני','חשמונאים']};
  const speciesLabels = {en:['Bear','Rabbit','Cat','Fox','Penguin','Sheep','Elephant','Zebra','Giraffe','Lion','Rhino','Owl','Squirrel','Hedgehog','Raccoon','Wolf','Horse','Cow','Llama','Goat','Camel','Kangaroo','Mouse','Seal','Otter','Hippo','Crocodile','Tiger','Panda','Koala','Frog','Turtle','Monkey','Deer','Parrot','Toucan','Flamingo','Chicken','Duck','Eagle','Peacock','Swan','Bee','Ladybug','Butterfly','Ant','Dragonfly','Beetle','Snail','Hamster'],he:['דוב','ארנב','חתול','שועל','פינגווין','כבשה','פיל','זברה','ג׳ירפה','אריה','קרנף','ינשוף','סנאי','קיפוד','דביבון','זאב','סוס','פרה','לאמה','עז','גמל','קנגורו','עכבר','כלב ים','לוטרה','היפופוטם','תנין','טיגריס','פנדה','קואלה','צפרדע','צב','קוף','אייל','תוכי','טוקן','פלמינגו','תרנגולת','ברווז','נשר','טווס','ברבור','דבורה','פרת משה רבנו','פרפר','נמלה','שפירית','חיפושית','חילזון','אוגר']};
  // Up to 150 characters. The first 50 are 50 different animals; 51-100 and
  // 101-150 bring the same animals back in new colours.
  // Theme 'hanukkah' (the default): 1-25 Greek soldiers, 26-50 Maccabees (and the
  // same split in each later group of 50). Theme 'animals': no costumes, no sides.
  const TEAM = 25, SPECIES = 50, MAX = 150;
  let COUNT = 50, THEME = 'hanukkah';
  // 'kavpop' (online site): bold mascot faces, sport headbands, idle animation.
  let STYLE = globalThis.KK_CLOUD ? 'kavpop' : 'classic';
  function setup({theme,count,style}={}) {
    if(style==='kavpop'||style==='classic')STYLE=style;
    if(theme==='hanukkah'||theme==='animals')THEME=theme;
    if(Number.isInteger(count)&&count>=1&&count<=MAX)COUNT=count;
  }
  const validId = id => Number.isInteger(id) && id >= 0 && id < MAX;
  const team = id => Math.floor((id % SPECIES) / TEAM);
  const shades = ['#c9773f','#6d8fd1','#8bbf6a','#d77fb0','#e0b341','#7fc6c9'];
  function coatFor(id) {
    const base=coats[id % SPECIES], round=Math.floor(id / SPECIES);
    if(round===0)return base;
    // Mix the animal's own colour with a bright shade so repeats look different.
    const mix=shades[(id % SPECIES + round*2) % shades.length], a=round===1?0.55:0.75;
    const c=(h,i)=>parseInt(h.slice(1+i*2,3+i*2),16);
    return '#'+[0,1,2].map(i=>Math.round(c(base,i)*(1-a)+c(mix,i)*a).toString(16).padStart(2,'0')).join('');
  }
  function describe(id,language='en') {
    const lang=language==='en'?'en':'he';
    if(!validId(id))return {id:null,code:null,species:null,label:lang==='he'?'\u05d1\u05d7\u05d9\u05e8\u05ea \u05d7\u05d9\u05d4':'Choose your animal'};
    const name=speciesLabels[lang][id % SPECIES];
    if(THEME!=='hanukkah')return {id,code:id+1,species:name,costume:null,costumeLabel:'',label:name+' - '+(id+1)};
    const variant=team(id),costumeLabel=costumes[lang][variant];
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
  // Outside Hanukkah a streak is a flame with the number of answers in a row.
  function flameArt(n) {
    return `<g class="streak-flame"><path d="M90 6q-34 34-26 62 6 22 26 26 20-4 26-26 8-28-26-62Z" fill="#f08a24"/><path d="M90 40q-14 16-10 30 3 10 10 12 7-2 10-12 4-14-10-30Z" fill="#ffd34d"/></g><text x="132" y="78" font-size="54" font-weight="900" fill="#f08a24" font-family="Arial,sans-serif">${n}</text>`;
  }
  function menorah(streak=0) {
    if(THEME==='animals'){const n=typeof streak==='number'&&Number.isFinite(streak)?Math.min(99,Math.max(0,Math.trunc(streak))):0;return `<svg class="party-menorah party-streak-flame" viewBox="0 0 180 104" focusable="false" aria-hidden="true">${flameArt(n)}</svg>`;}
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


  const classicFace='<ellipse cx="63" cy="72" rx="4" ry="5" fill="#433a49"/><ellipse cx="97" cy="72" rx="4" ry="5" fill="#433a49"/><circle cx="64" cy="70.7" r="1.3" fill="#fffdf6"/><circle cx="98" cy="70.7" r="1.3" fill="#fffdf6"/><ellipse cx="49" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/><ellipse cx="111" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/>';
  const classicMouths='<path class="character-mouth-neutral" d="M70 93q5 5 10 0 5 5 10 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/><path class="character-mouth-happy" d="M69 92q11 12 22 0" fill="none" stroke="#856473" stroke-width="2.8" stroke-linecap="round"/><path class="character-mouth-sad" d="M71 99q9-7 18 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/>';
  // KavPop! style, after the red panda mascot: sport headband, determined brows,
  // big shiny eyes and an open grin. Outlines come from brand.css.
  const INK='#1a0a24', BANDS=['#2fe0c8','#ff5c8a','#ffc81f','#8b5cf6'];
  function kavpopFace(id,dressed) {
    const band=dressed?'':`<path class="kp-band" d="M45 53q35-21 70 0l-2 8q-33-17-66 0Z" fill="${BANDS[id%BANDS.length]}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
    return `${band}<path d="M53 61l13 4M107 61l-13 4" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><g class="character-eyes"><ellipse cx="63" cy="74" rx="6" ry="7.5" fill="${INK}"/><ellipse cx="97" cy="74" rx="6" ry="7.5" fill="${INK}"/><circle cx="65.2" cy="71" r="2.4" fill="#fff"/><circle cx="99.2" cy="71" r="2.4" fill="#fff"/><circle cx="61" cy="77.5" r="1" fill="#fff"/><circle cx="95" cy="77.5" r="1" fill="#fff"/></g><ellipse cx="48" cy="87" rx="7" ry="4" fill="#ff7f9c" opacity=".55"/><ellipse cx="112" cy="87" rx="7" ry="4" fill="#ff7f9c" opacity=".55"/>`;
  }
  const kavpopMouths=`<g class="character-mouth-neutral"><path d="M69 89q11 14 22 0-11 5-22 0Z" fill="#6b1530" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M75 96q5-4 10 0-5 4-10 0Z" fill="#ff6f8e"/></g><g class="character-mouth-happy"><path d="M67 88q13 19 26 0-13 5-26 0Z" fill="#6b1530" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M74 97q6-4 12 0-6 5-12 0Z" fill="#ff6f8e"/></g><path class="character-mouth-sad" d="M71 99q9-8 18 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  const knownReactions = new Set(['idle','fast','happy','sad','wrong']);

  function animalArt(kind,fur) {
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
      mask = '<path d="m65 44 5 13m10-16v14m15-11-5 13" fill="none" stroke="#ca9858" stroke-width="5" stroke-linecap="round"/>';
      muzzle = `<ellipse cx="71" cy="88" rx="12" ry="10" fill="${cream}"/><ellipse cx="89" cy="88" rx="12" ry="10" fill="${cream}"/><path d="M75 80h10l-5 7Z" fill="#b77f88"/>`;
      whiskers = '<path d="m47 84-19-4m19 11-21 3m87-10 19-4m-19 11 21 3" fill="none" stroke="#7e7887" stroke-width="2" stroke-linecap="round"/>';
      tail = `<path d="M109 151q39 5 25-33" fill="none" stroke="${fur}" stroke-width="16" stroke-linecap="round"/>`;
    } else if (kind === 'fox') {
      ears = `<path d="M40 67 35 21q-1-8 7-3l30 27m16 0 30-27q8-5 7 3l-5 46Z" fill="${fur}"/><path d="m43 49-2-20 17 17m44 0 17-17-2 20" fill="none" stroke="${cream}" stroke-width="8" stroke-linecap="round"/>`;
      mask = `<path d="M39 71q19 3 41 18 22-15 41-18-3 37-41 38Q42 108 39 71Z" fill="${cream}"/>`;
      muzzle = '<ellipse cx="80" cy="85" rx="7" ry="5" fill="#59434e"/>';
      paws = '#ad744f';
      tail = `<path d="M111 154q43-3 36-42-26 1-42 31Z" fill="${fur}"/><path d="M133 119q7-5 14-7 3 17-3 25l-8-6-7 4Z" fill="${cream}"/>`;
    } else if (kind === 'penguin') {
      mask = `<path d="M45 76q-3-35 21-29l14 13 14-13q24-6 21 29-1 31-35 31T45 76Z" fill="${cream}"/>`;
      muzzle = '<path d="M69 82q11-8 22 0l-11 12Z" fill="#e9af58"/>';
      paws = '#e7ae5e';
    } else if (kind === 'sheep') {
      ears = '<ellipse cx="39" cy="74" rx="15" ry="10" transform="rotate(20 39 74)" fill="#c8aa8e"/><ellipse cx="121" cy="74" rx="15" ry="10" transform="rotate(-20 121 74)" fill="#c8aa8e"/>';
      mask = `<ellipse cx="80" cy="79" rx="30" ry="28" fill="#d4b99b"/><g fill="${fur}"><circle cx="47" cy="53" r="13"/><circle cx="59" cy="40" r="14"/><circle cx="80" cy="35" r="15"/><circle cx="101" cy="40" r="14"/><circle cx="113" cy="53" r="13"/></g>`;
      muzzle = `<ellipse cx="80" cy="90" rx="19" ry="12" fill="${cream}"/><path d="M75 82q5-3 10 0l-5 5Z" fill="#867080"/>`;
      paws = '#b7997d';
      tail = `<circle cx="117" cy="146" r="13" fill="${fur}"/>`;
    } else if (kind === 'elephant') {
      ears = '<g fill="#a2b5d1" stroke="#819abb" stroke-width="3"><ellipse cx="38" cy="72" rx="30" ry="39" transform="rotate(-18 38 72)"/><ellipse cx="122" cy="72" rx="30" ry="39" transform="rotate(18 122 72)"/></g><g fill="#e5bad0"><ellipse cx="31" cy="73" rx="17" ry="24"/><ellipse cx="129" cy="73" rx="17" ry="24"/></g>';
      muzzle = '<path d="M81 82v17q0 22 20 22 17 0 16-16" fill="none" stroke="#819abb" stroke-width="21" stroke-linecap="round"/><path d="M81 81v17q0 20 20 20 14 0 14-13" fill="none" stroke="#aec5df" stroke-width="15" stroke-linecap="round"/><path d="m82 95 7 1m-7 6 8 2" stroke="#819abb" stroke-width="2" stroke-linecap="round"/>';
    } else if (kind === 'zebra') {
      ears = '<path d="M54 52Q31 46 42 15q19 0 24 31m28 0q5-31 24-31 11 31-12 37M71 43Q68 19 80 14q13 8 9 29" fill="#46475e"/><path d="m49 37-4-13m66 13 4-13" stroke="#efb8bc" stroke-width="5" stroke-linecap="round"/>';
      mask = '<path d="m38 60 17 5-16 3m1 8 20 4-16 6m78-26-17 5 16 3m-1 8-20 4 16 6M68 39l12 13 12-13" fill="#47495f"/>';
      muzzle = '<ellipse cx="80" cy="93" rx="26" ry="16" fill="#a1a0af"/><circle cx="71" cy="87" r="3" fill="#525369"/><circle cx="89" cy="87" r="3" fill="#525369"/>';
    } else if (kind === 'giraffe') {
      ears = '<g fill="#f2bb65"><ellipse cx="44" cy="48" rx="17" ry="9" transform="rotate(24 44 48)"/><ellipse cx="116" cy="48" rx="17" ry="9" transform="rotate(-24 116 48)"/></g><path d="m68 43-5-25m29 25 5-25" stroke="#d89957" stroke-width="8" stroke-linecap="round"/><circle cx="62" cy="17" r="7" fill="#a36d44"/><circle cx="98" cy="17" r="7" fill="#a36d44"/>';
      mask = '<path d="m44 62 9-11 12 6-4 10-12 4Zm54-5 8-6 10 10-4 9-12-3ZM68 51l9-7 8 2 4 8-8 7-9-2Z" fill="#bd8252"/>';
      muzzle = '<ellipse cx="80" cy="93" rx="21" ry="16" fill="#ffe5ad"/><circle cx="72" cy="87" r="2.7" fill="#8f5c4c"/><circle cx="88" cy="87" r="2.7" fill="#8f5c4c"/>';
      tail = '<path d="M105 152q28 12 33-13" fill="none" stroke="#d38d53" stroke-width="5"/><ellipse cx="139" cy="137" rx="6" ry="8" fill="#a36d44"/>';
    } else if (kind === 'lion') {
      ears = '<path d="M80 19q13-4 21 7 18-3 24 12 17 0 20 17 10 11 3 25 7 18-8 30-3 19-21 19-10 14-27 8-12 9-24 0-17 6-27-8-18 0-21-19Q5 98 12 80 5 66 15 55q3-17 20-17 6-15 24-12 8-11 21-7Z" fill="#b8744c" stroke="#a35f40" stroke-width="3"/><circle cx="48" cy="52" r="11" fill="#efbc71"/><circle cx="112" cy="52" r="11" fill="#efbc71"/>';
      muzzle = '<ellipse cx="80" cy="91" rx="24" ry="17" fill="#fff0c7"/><path d="M72 81q8-5 16 0l-8 8Z" fill="#774b4a"/><circle cx="63" cy="91" r="2" fill="#aa775a"/><circle cx="97" cy="91" r="2" fill="#aa775a"/>';
      tail = '<path d="M111 154q34 5 27-28" fill="none" stroke="#d59559" stroke-width="8" stroke-linecap="round"/><ellipse cx="138" cy="124" rx="9" ry="11" fill="#a96148"/>';
    } else if (kind === 'rhino') {
      ears = `<path d="M49 49Q32 23 47 21q17 0 22 22m22 0q5-22 22-22 15 2-2 28" fill="${fur}" stroke="#889795" stroke-width="3"/>`;
      muzzle = '<ellipse cx="80" cy="95" rx="30" ry="17" fill="#8faaa6"/><path d="M68 94q11-15 13-36 11 16 12 34Z" fill="#f7e8cc" stroke="#758984" stroke-width="2.5"/><circle cx="62" cy="96" r="3" fill="#58726e"/><circle cx="98" cy="96" r="3" fill="#58726e"/>';
    } else if (kind === 'owl') {
      ears = '<path d="M42 61 39 32l29 11m24 0 29-11-3 29" fill="#90684f"/>';
      mask = '<g fill="#fbecd4" stroke="#916a57" stroke-width="3"><circle cx="61" cy="72" r="22"/><circle cx="99" cy="72" r="22"/></g><path d="m73 85 7 12 7-12Z" fill="#e6ad59"/>';
    } else if (kind === 'hippo') {
      ears = `<circle cx="47" cy="45" r="13" fill="${fur}"/><circle cx="113" cy="45" r="13" fill="${fur}"/><path d="M41 45h12m54 0h12" stroke="#e8b9ce" stroke-width="5" stroke-linecap="round"/>`;
      muzzle = '<rect x="42" y="81" width="76" height="35" rx="17" fill="#d5b5d5"/><circle cx="66" cy="91" r="4" fill="#876f91"/><circle cx="94" cy="91" r="4" fill="#876f91"/><rect x="58" y="103" width="10" height="12" rx="3" fill="#fff8ec"/><rect x="92" y="103" width="10" height="12" rx="3" fill="#fff8ec"/>';
    } else if (kind === 'crocodile') {
      ears = '<path d="m40 56 8-25 17 13 15-20 14 20 18-13 8 25Z" fill="#579374"/>';
      muzzle = '<path d="M38 86q42-13 84 0l-4 24q-38 15-76 0Z" fill="#afd493"/><path d="m46 101 6 10 7-10m42 0 7 10 6-10" fill="#fff8ec"/><ellipse cx="53" cy="90" rx="4" ry="2.5" fill="#51795e"/><ellipse cx="107" cy="90" rx="4" ry="2.5" fill="#51795e"/>';
      tail = '<path d="M101 149q29 10 44-28 9 29-10 43-17 12-35-3Z" fill="#69a47d"/><path d="m126 146 2-10 7 4" fill="#3e8163"/>';
    } else if (kind === 'tiger') {
      ears = '<circle cx="45" cy="44" r="15" fill="#674c47"/><circle cx="115" cy="44" r="15" fill="#674c47"/><circle cx="45" cy="44" r="8" fill="#edac75"/><circle cx="115" cy="44" r="8" fill="#edac75"/>';
      mask = '<path d="m63 41 9 18m8-19v17m17-16-9 18M40 66l16 3m-14 9 14 1m64-13-16 3m14 9-14 1" fill="none" stroke="#694a44" stroke-width="6" stroke-linecap="round"/>';
      muzzle = '<ellipse cx="80" cy="91" rx="25" ry="15" fill="#fff0ce"/><path d="m73 81 7-3 7 3-7 8Z" fill="#86585d"/>';
      tail = '<path d="M109 153q38 8 28-27" fill="none" stroke="#e49a58" stroke-width="13" stroke-linecap="round"/><path d="m131 135 10-2m-17 16 8 9" stroke="#674c47" stroke-width="4" stroke-linecap="round"/>';
    } else if (kind === 'panda') {
      ears = '<circle cx="43" cy="42" r="17" fill="#56536b"/><circle cx="117" cy="42" r="17" fill="#56536b"/>';
      mask = '<ellipse cx="61" cy="72" rx="14" ry="18" transform="rotate(23 61 72)" fill="#686278"/><ellipse cx="99" cy="72" rx="14" ry="18" transform="rotate(-23 99 72)" fill="#686278"/>';
      muzzle = '<ellipse cx="80" cy="86" rx="8" ry="6" fill="#504a64"/>';
      paws = '#686278';
    } else if (kind === 'koala') {
      ears = '<g fill="#a8a9bc" stroke="#8d8fa7" stroke-width="3"><circle cx="38" cy="66" r="24"/><circle cx="122" cy="66" r="24"/></g><g fill="#ddd0df"><circle cx="36" cy="66" r="15"/><circle cx="124" cy="66" r="15"/></g>';
      muzzle = '<ellipse cx="80" cy="81" rx="11" ry="16" fill="#666276"/>';
    } else if (kind === 'frog') {
      ears = '<g fill="#94bc7d"><circle cx="54" cy="49" r="21"/><circle cx="106" cy="49" r="21"/></g>';
      mask = '<g fill="#e8efb2"><circle cx="61" cy="69" r="16"/><circle cx="99" cy="69" r="16"/></g><path d="M50 90q30 22 60 0" fill="none" stroke="#5d865c" stroke-width="4" stroke-linecap="round"/>';
      paws = '#79a66d';
    } else if (kind === 'turtle') {
      tail = '<ellipse cx="82" cy="134" rx="53" ry="39" fill="#859665" stroke="#677e57" stroke-width="5"/><path d="M40 142 56 123m65 19-16-19m-32 35 8-19 11 19" fill="none" stroke="#afbc79" stroke-width="6" stroke-linecap="round"/>';
      mask = '<path d="M48 91q33-14 64 0-7 22-32 24-25-2-32-24Z" fill="#c7d994"/>';
      muzzle = '<circle cx="75" cy="85" r="2" fill="#50745c"/><circle cx="85" cy="85" r="2" fill="#50745c"/>';
    } else if (kind === 'monkey') {
      ears = '<g fill="#a87759"><circle cx="37" cy="74" r="17"/><circle cx="123" cy="74" r="17"/></g><g fill="#e8b899"><circle cx="36" cy="74" r="9"/><circle cx="124" cy="74" r="9"/></g>';
      mask = '<path d="M45 68q4-24 35-10 32-14 35 10 4 37-35 43-39-6-35-43Z" fill="#f0c9a2"/>';
      tail = '<path d="M111 148q42 13 39-15-2-22-16-14-7 7 0 11" fill="none" stroke="#a87759" stroke-width="9" stroke-linecap="round"/>';
    } else if (kind === 'deer') {
      ears = '<path d="M59 48Q31 49 27 28q26-6 38 14m30 0q12-20 38-14-4 21-32 20" fill="#b98261"/><path d="M63 40 58 16m1 13-10-9m11 4 5-12m32 28 5-24m-1 13 10-9m-11 4-5-12" fill="none" stroke="#94694f" stroke-width="5" stroke-linecap="round"/>';
      mask = '<g fill="#fff1d9"><circle cx="54" cy="57" r="3"/><circle cx="64" cy="52" r="2.5"/><circle cx="106" cy="57" r="3"/><circle cx="96" cy="52" r="2.5"/><ellipse cx="80" cy="93" rx="20" ry="13"/></g>';
      muzzle = '<path d="M73 84q7-5 14 0l-7 7Z" fill="#6d4d53"/>';
    } else if (kind === 'parrot') {
      ears = '<path d="M72 43Q48 16 66 12q11 3 17 21 5-23 18-17 10 12-9 28Z" fill="#df9478"/>';
      mask = '<g fill="#fff3d5"><circle cx="62" cy="72" r="14"/><circle cx="98" cy="72" r="14"/></g>';
      muzzle = '<path d="M68 83q17-13 29 1 0 14-18 17l4-9Z" fill="#edb960" stroke="#c98558" stroke-width="2.5"/>';
      tail = '<path d="m102 147 36 4-24 32-10-9Z" fill="#4e9b89"/><path d="m114 176 17-24" stroke="#edba72" stroke-width="4"/>';
    } else if (kind === 'toucan') {
      mask = '<ellipse cx="81" cy="78" rx="34" ry="31" fill="#fbf0d1"/>';
      muzzle = '<path d="M79 92q29-27 60-13 13 5 11 22-30 7-71-3Z" fill="#e9a854" stroke="#c27d45" stroke-width="3"/><path d="M136 80q15 5 14 21l-17 3q5-14 3-24Z" fill="#64657d"/>';
    } else if (kind === 'flamingo') {
      ears = '<path d="M69 47q-18-22-6-29 13 0 16 20 5-29 18-23 7 10-3 31Z" fill="#da819d"/>';
      muzzle = '<path d="M78 83q33-13 43 4 5 14-13 22l-7-14Z" fill="#f6c5ca"/><path d="M111 90q10-3 11 4 0 9-14 15l-4-9Z" fill="#625971"/>';
      tail = '<path d="M40 130q-17-4-25-20-2 23 22 36Z" fill="#e88ca7"/>';

    } else if (kind === 'squirrel') {
      ears = `<path d="M46 52 44 26l20 16m32 0 20-16-2 26Z" fill="${fur}"/><path d="m49 44-1-10 8 6m48 0 8-6-1 10" fill="none" stroke="#f4c9a8" stroke-width="5" stroke-linecap="round"/>`;
      muzzle = `<ellipse cx="80" cy="89" rx="17" ry="12" fill="${cream}"/><ellipse cx="80" cy="83" rx="5" ry="4" fill="#5b3b33"/>`;
      tail = `<path d="M108 160q46-6 38-55-4-25-24-20 12 22-4 40-12 14-10 35Z" fill="${fur}" stroke="#a65f2f" stroke-width="3"/><path d="M125 102q10 18-3 34" fill="none" stroke="#f0b98a" stroke-width="6" stroke-linecap="round"/>`;
    } else if (kind === 'hedgehog') {
      ears = '<path d="M37 72 30 42l17 12-2-28 18 18 6-26 11 24 11-24 6 26 18-18-2 28 17-12-7 30Z" fill="#7d5c43"/>';
      mask = `<ellipse cx="80" cy="82" rx="31" ry="26" fill="#f2dcc0"/>`;
      muzzle = '<ellipse cx="80" cy="93" rx="12" ry="8" fill="#f8e9d6"/><circle cx="80" cy="89" r="5" fill="#463338"/>';
      tail = '<path d="M107 118l20-6-8 16 18 4-15 11 12 13-19-1" fill="#7d5c43"/>';
    } else if (kind === 'raccoon') {
      ears = `<path d="M42 58 40 30l22 12m36 0 22-12-2 28Z" fill="${fur}" stroke="#6f6f7c" stroke-width="3"/>`;
      mask = '<path d="M42 70q18-14 38 0 20-14 38 0-6 15-18 13l-20-2-20 2q-12 2-18-13Z" fill="#4c4b58"/>';
      muzzle = `<ellipse cx="80" cy="92" rx="17" ry="11" fill="${cream}"/><ellipse cx="80" cy="86" rx="6" ry="4" fill="#3f3d48"/>`;
      tail = '<path d="M108 156q32 2 36-30" fill="none" stroke="#9a9aa6" stroke-width="14" stroke-linecap="round"/><path d="m122 151 6-9m7-4 6-8" stroke="#4c4b58" stroke-width="8" stroke-linecap="round"/>';
    } else if (kind === 'wolf') {
      ears = `<path d="M42 62 40 18l30 26m20 0 30-26-2 44Z" fill="${fur}" stroke="#6d7787" stroke-width="3"/><path d="m46 46 0-18 14 12m40 0 14-12v18" fill="#d9dfe8"/>`;
      mask = '<path d="M46 76q16 4 34 18 18-14 34-18-4 30-34 32-30-2-34-32Z" fill="#eef1f5"/>';
      muzzle = '<ellipse cx="80" cy="88" rx="8" ry="6" fill="#3e4250"/>';
      tail = `<path d="M108 154q40-2 40-36-24 4-38 26Z" fill="${fur}"/><path d="M138 120q8-2 10-2 0 12-6 18Z" fill="#eef1f5"/>`;
    } else if (kind === 'horse') {
      ears = `<path d="M54 46 50 20l16 18m28 0 16-18-4 26Z" fill="${fur}"/><path d="M66 36q14-14 30-2-6 14-14 18-8-8-16-16Z" fill="#5a3a26"/>`;
      muzzle = '<ellipse cx="80" cy="96" rx="25" ry="17" fill="#d9a77e"/><ellipse cx="70" cy="96" rx="4" ry="5" fill="#6d4630"/><ellipse cx="90" cy="96" rx="4" ry="5" fill="#6d4630"/>';
      tail = '<path d="M108 140q30 6 28 38-14-6-20-20" fill="#5a3a26"/>';
    } else if (kind === 'cow') {
      ears = '<ellipse cx="38" cy="66" rx="16" ry="9" transform="rotate(-20 38 66)" fill="#f4efe8" stroke="#8b7f74" stroke-width="2"/><ellipse cx="122" cy="66" rx="16" ry="9" transform="rotate(20 122 66)" fill="#f4efe8" stroke="#8b7f74" stroke-width="2"/><path d="M52 48q-6-14 4-22m48 22q6-14-4-22" fill="none" stroke="#e8d2a6" stroke-width="7" stroke-linecap="round"/>';
      mask = '<path d="M50 56q10-14 26-6 4 14-8 20-14 2-18-14Zm56 4q8 4 6 16-10 4-14-6Z" fill="#4a4048"/>';
      muzzle = '<ellipse cx="80" cy="97" rx="26" ry="15" fill="#f2b7c0"/><ellipse cx="70" cy="97" rx="4" ry="3" fill="#a8606e"/><ellipse cx="90" cy="97" rx="4" ry="3" fill="#a8606e"/>';
      tail = '<path d="M110 150q26 4 26-24" fill="none" stroke="#8b7f74" stroke-width="4"/><circle cx="136" cy="124" r="6" fill="#4a4048"/>';
    } else if (kind === 'llama') {
      ears = `<path d="M54 46q-10-26 0-30 10 4 8 30m36 0q-2-26 8-30 10 4 0 30" fill="${fur}" stroke="#c9b48e" stroke-width="3"/><g fill="#fffaf0"><circle cx="66" cy="38" r="10"/><circle cx="80" cy="34" r="11"/><circle cx="94" cy="38" r="10"/></g>`;
      muzzle = '<ellipse cx="80" cy="94" rx="18" ry="14" fill="#fffaf0"/><path d="M74 90q6 6 12 0" fill="none" stroke="#7d6a55" stroke-width="2.5"/>';
    } else if (kind === 'goat') {
      ears = '<ellipse cx="38" cy="70" rx="17" ry="8" transform="rotate(-10 38 70)" fill="#d8ccb8"/><ellipse cx="122" cy="70" rx="17" ry="8" transform="rotate(10 122 70)" fill="#d8ccb8"/><path d="M62 42q-14-22 4-30m28 30q14-22-4-30" fill="none" stroke="#a89880" stroke-width="7" stroke-linecap="round"/>';
      muzzle = '<ellipse cx="80" cy="94" rx="17" ry="12" fill="#f5efe4"/><path d="M76 88h8l-4 5Z" fill="#8b6f6a"/><path d="M73 106q7 16 14 0Z" fill="#cfc2ac"/>';
    } else if (kind === 'camel') {
      ears = `<ellipse cx="50" cy="52" rx="7" ry="10" fill="${fur}"/><ellipse cx="110" cy="52" rx="7" ry="10" fill="${fur}"/><path d="M60 40q20-12 40 0" fill="none" stroke="#b9874f" stroke-width="6" stroke-linecap="round"/>`;
      muzzle = '<ellipse cx="80" cy="95" rx="22" ry="15" fill="#efcf9c"/><path d="M70 92q4-3 6 0m8 0q2-3 6 0" fill="none" stroke="#7c5a39" stroke-width="2.5"/><path d="M72 104q8 6 16 0" fill="none" stroke="#7c5a39" stroke-width="2"/>';
      tail = '<path d="M50 112q30-30 60 0" fill="#c4935a"/>';
    } else if (kind === 'kangaroo') {
      ears = `<ellipse cx="58" cy="30" rx="10" ry="22" transform="rotate(-14 58 30)" fill="${fur}"/><ellipse cx="102" cy="30" rx="10" ry="22" transform="rotate(14 102 30)" fill="${fur}"/><ellipse cx="58" cy="30" rx="5" ry="14" transform="rotate(-14 58 30)" fill="#f0c3a8"/><ellipse cx="102" cy="30" rx="5" ry="14" transform="rotate(14 102 30)" fill="#f0c3a8"/>`;
      muzzle = `<ellipse cx="80" cy="90" rx="18" ry="13" fill="${cream}"/><ellipse cx="80" cy="84" rx="6" ry="4" fill="#5a3d30"/>`;
      tail = `<path d="M110 160q30 10 40 0-14-6-34-20Z" fill="${fur}"/><path d="M66 140q14 10 28 0v14q-14 8-28 0Z" fill="#e8c09c"/>`;
    } else if (kind === 'mouse') {
      ears = `<circle cx="42" cy="44" r="22" fill="${fur}"/><circle cx="118" cy="44" r="22" fill="${fur}"/><circle cx="42" cy="44" r="13" fill="#f0bfcd"/><circle cx="118" cy="44" r="13" fill="#f0bfcd"/>`;
      muzzle = '<ellipse cx="80" cy="89" rx="13" ry="9" fill="#f5f0f7"/><circle cx="80" cy="84" r="4.5" fill="#e48aa5"/>';
      whiskers = '<path d="m60 88-24-5m24 11-24 3m64-9 24-5m-24 11 24 3" fill="none" stroke="#8f889c" stroke-width="2" stroke-linecap="round"/>';
      tail = '<path d="M110 156q36 6 30-26-2-10 8-12" fill="none" stroke="#e48aa5" stroke-width="4" stroke-linecap="round"/>';
    } else if (kind === 'seal') {
      mask = '<ellipse cx="80" cy="84" rx="28" ry="20" fill="#c9d6e3"/>';
      muzzle = '<ellipse cx="80" cy="82" rx="7" ry="5" fill="#3d4757"/><ellipse cx="70" cy="91" rx="10" ry="7" fill="#dfe8f1"/><ellipse cx="90" cy="91" rx="10" ry="7" fill="#dfe8f1"/>';
      whiskers = '<path d="m60 90-22-3m22 8-20 4m60-9 22-3m-22 8 20 4" fill="none" stroke="#6b7a8c" stroke-width="2" stroke-linecap="round"/>';
      tail = '<path d="M104 158l28-6-6 18Z" fill="#7f93a8"/>';
    } else if (kind === 'otter') {
      ears = `<circle cx="46" cy="52" r="9" fill="${fur}"/><circle cx="114" cy="52" r="9" fill="${fur}"/>`;
      mask = '<ellipse cx="80" cy="86" rx="30" ry="22" fill="#e9d2b6"/>';
      muzzle = '<ellipse cx="80" cy="82" rx="8" ry="6" fill="#3f2a22"/><path d="M72 92q8 6 16 0" fill="none" stroke="#3f2a22" stroke-width="2.5"/>';
      whiskers = '<path d="m58 88-20-4m20 10-20 2m64-8 20-4m-20 10 20 2" fill="none" stroke="#6b4d3d" stroke-width="2" stroke-linecap="round"/>';
      tail = `<path d="M110 156q34 4 38-24" fill="none" stroke="${fur}" stroke-width="14" stroke-linecap="round"/>`;
    } else if (kind === 'chicken') {
      ears = '<path d="M62 40q-2-18 10-14 4-14 14-6 10-8 14 8 10 0 4 14Z" fill="#e2463e"/>';
      muzzle = '<path d="M70 82h20l-10 12Z" fill="#f2a83b"/><path d="M76 96q4 12 8 0Z" fill="#e2463e"/>';
      paws = '#f2a83b';
      tail = '<path d="M108 128q26-20 30 4 8-16 16 0-10 16-40 10Z" fill="#f0e6d2"/>';
    } else if (kind === 'duck') {
      mask = '<path d="M74 34q8-12 16-2" fill="none" stroke="#e8c24a" stroke-width="5" stroke-linecap="round"/>';
      muzzle = '<ellipse cx="80" cy="90" rx="22" ry="10" fill="#f39a3c"/><path d="M60 90q20 6 40 0" fill="none" stroke="#c96f22" stroke-width="2.5"/>';
      paws = '#f39a3c';
      tail = '<path d="M112 140q20-10 26-24 2 22-20 30Z" fill="#f5d96b"/>';
    } else if (kind === 'eagle') {
      mask = '<path d="M42 70q4-38 38-40 34 2 38 40-14-12-38-12T42 70Z" fill="#fbfbf6"/>';
      muzzle = '<path d="M68 76q12-6 24 0 4 14-12 24 6-12-12-24Z" fill="#f1b632"/>';
      paws = '#f1b632';
      tail = '<path d="M60 160l20 18 20-18Z" fill="#fbfbf6"/>';
    } else if (kind === 'peacock') {
      tail = '<g><path d="M80 150Q10 120 20 60 40 90 80 130 120 90 140 60 150 120 80 150Z" fill="#2c9c8a" opacity=".9"/><g fill="#f2c43c"><circle cx="34" cy="84" r="7"/><circle cx="126" cy="84" r="7"/><circle cx="56" cy="108" r="7"/><circle cx="104" cy="108" r="7"/></g><g fill="#2a4f9e"><circle cx="34" cy="84" r="3.5"/><circle cx="126" cy="84" r="3.5"/><circle cx="56" cy="108" r="3.5"/><circle cx="104" cy="108" r="3.5"/></g></g>';
      ears = '<path d="M80 34V16m-8 18-6-14m22 14 6-14" stroke="#2a4f9e" stroke-width="3" stroke-linecap="round"/><g fill="#2c9c8a"><circle cx="80" cy="14" r="4"/><circle cx="65" cy="18" r="4"/><circle cx="95" cy="18" r="4"/></g>';
      muzzle = '<path d="M72 82h16l-8 10Z" fill="#e3a63b"/>';
    } else if (kind === 'swan') {
      mask = '<path d="M60 40q20-14 40 0" fill="none" stroke="#f2f4fb" stroke-width="6" stroke-linecap="round"/>';
      muzzle = '<path d="M70 82q10-6 20 0l-10 14Z" fill="#f08a3a"/><path d="M72 81q8-6 16 0" fill="none" stroke="#2f2f3a" stroke-width="4" stroke-linecap="round"/>';
      paws = '#3a3a46';
      tail = '<path d="M108 140q24-4 30-22 4 20-22 30Z" fill="#f2f4fb" stroke="#c9cfe0" stroke-width="2"/>';
    } else if (kind === 'bee') {
      ears = '<path d="M64 40Q56 20 48 14m48 26q8-20 16-26" fill="none" stroke="#3a2f2a" stroke-width="3" stroke-linecap="round"/><circle cx="48" cy="14" r="5" fill="#3a2f2a"/><circle cx="112" cy="14" r="5" fill="#3a2f2a"/>';
      mask = '<path d="M50 52q30-12 60 0" fill="none" stroke="#3a2f2a" stroke-width="7"/>';
      muzzle = '<path d="M72 90q8 6 16 0" fill="none" stroke="#3a2f2a" stroke-width="3" stroke-linecap="round"/>';
      tail = '<g fill="#eaf6ff" stroke="#9cc7e4" stroke-width="2" opacity=".9"><ellipse cx="44" cy="108" rx="18" ry="11" transform="rotate(-30 44 108)"/><ellipse cx="116" cy="108" rx="18" ry="11" transform="rotate(30 116 108)"/></g><path d="M50 122h60m-56 18h52m-44 18h36" stroke="#3a2f2a" stroke-width="7"/>';
    } else if (kind === 'ladybug') {
      ears = '<path d="M66 40Q60 22 52 18m42 22q6-18 14-22" fill="none" stroke="#2a2730" stroke-width="3" stroke-linecap="round"/><circle cx="52" cy="18" r="4" fill="#2a2730"/><circle cx="108" cy="18" r="4" fill="#2a2730"/>';
      mask = '<path d="M44 60q36-30 72 0" fill="#2a2730"/><g fill="#2a2730"><circle cx="50" cy="86" r="5"/><circle cx="110" cy="86" r="5"/></g>';
      muzzle = '<path d="M72 92q8 6 16 0" fill="none" stroke="#2a2730" stroke-width="3" stroke-linecap="round"/>';
      tail = '<path d="M80 98v68" stroke="#2a2730" stroke-width="3"/><g fill="#2a2730"><circle cx="62" cy="128" r="6"/><circle cx="98" cy="128" r="6"/><circle cx="66" cy="152" r="5"/><circle cx="94" cy="152" r="5"/></g>';
    } else if (kind === 'butterfly') {
      ears = '<path d="M68 38Q62 18 54 12m38 26q6-20 14-26" fill="none" stroke="#4a3a5e" stroke-width="3" stroke-linecap="round"/><circle cx="54" cy="12" r="4" fill="#4a3a5e"/><circle cx="106" cy="12" r="4" fill="#4a3a5e"/>';
      muzzle = '<path d="M72 90q8 6 16 0" fill="none" stroke="#4a3a5e" stroke-width="3" stroke-linecap="round"/>';
      tail = '<g stroke="#7c5fb0" stroke-width="2.5"><path d="M44 110Q4 84 14 128q8 26 34 10Z" fill="#f6a6c9"/><path d="M116 110q40-26 30 18-8 26-34 10Z" fill="#f6a6c9"/><path d="M48 140q-26 4-18 26 14 8 24-10Z" fill="#9ed2f5"/><path d="M112 140q26 4 18 26-14 8-24-10Z" fill="#9ed2f5"/></g>';
    } else if (kind === 'ant') {
      ears = '<path d="M66 40Q58 22 46 22m48 18q8-18 20-18" fill="none" stroke="#3b2a22" stroke-width="3" stroke-linecap="round"/>';
      muzzle = '<path d="M72 92q8 6 16 0" fill="none" stroke="#2c1e18" stroke-width="3" stroke-linecap="round"/>';
      tail = '<ellipse cx="80" cy="172" rx="22" ry="12" fill="#5a3e31"/><path d="M42 140l-14 10m90-10 14 10M44 156l-14 12m86-12 14 12" stroke="#3b2a22" stroke-width="3" stroke-linecap="round"/>';
    } else if (kind === 'dragonfly') {
      ears = '<g fill="#2f7f9a"><circle cx="58" cy="50" r="12"/><circle cx="102" cy="50" r="12"/></g><g fill="#bfeaf3"><circle cx="55" cy="47" r="4"/><circle cx="99" cy="47" r="4"/></g>';
      muzzle = '<path d="M72 92q8 6 16 0" fill="none" stroke="#24566a" stroke-width="3" stroke-linecap="round"/>';
      tail = '<g fill="#e8f8ff" stroke="#8cc9da" stroke-width="2" opacity=".9"><ellipse cx="34" cy="112" rx="30" ry="8" transform="rotate(-12 34 112)"/><ellipse cx="126" cy="112" rx="30" ry="8" transform="rotate(12 126 112)"/><ellipse cx="38" cy="130" rx="26" ry="7" transform="rotate(10 38 130)"/><ellipse cx="122" cy="130" rx="26" ry="7" transform="rotate(-10 122 130)"/></g>';
    } else if (kind === 'beetle') {
      ears = '<path d="M80 36V12m0 0-8 6m8-6 8 6" fill="none" stroke="#2f5a43" stroke-width="5" stroke-linecap="round"/>';
      mask = '<path d="M44 66q36-24 72 0" fill="none" stroke="#2f5a43" stroke-width="6"/>';
      muzzle = '<path d="M72 92q8 6 16 0" fill="none" stroke="#1f3b2c" stroke-width="3" stroke-linecap="round"/>';
      tail = '<path d="M80 100v66" stroke="#2f5a43" stroke-width="3"/><path d="M58 112q22-8 44 0" fill="none" stroke="#8fd1a8" stroke-width="3" opacity=".7"/>';
    } else if (kind === 'snail') {
      ears = '<path d="M68 40 62 16m30 24 6-24" stroke="#bfa57a" stroke-width="4" stroke-linecap="round"/><circle cx="62" cy="14" r="5" fill="#bfa57a"/><circle cx="98" cy="14" r="5" fill="#bfa57a"/>';
      muzzle = '<path d="M72 90q8 6 16 0" fill="none" stroke="#7c6440" stroke-width="3" stroke-linecap="round"/>';
      tail = '<circle cx="112" cy="128" r="30" fill="#d98e5b" stroke="#a8603a" stroke-width="3"/><path d="M112 128m-18 0a18 18 0 1 1 18 18 12 12 0 1 1-10-12 6 6 0 1 1 6 6" fill="none" stroke="#a8603a" stroke-width="3"/>';
    } else if (kind === 'hamster') {
      ears = `<circle cx="48" cy="44" r="12" fill="${fur}"/><circle cx="112" cy="44" r="12" fill="${fur}"/><circle cx="48" cy="44" r="6" fill="#f0bfa8"/><circle cx="112" cy="44" r="6" fill="#f0bfa8"/>`;
      mask = '<ellipse cx="54" cy="90" rx="16" ry="13" fill="#fbe9d6"/><ellipse cx="106" cy="90" rx="16" ry="13" fill="#fbe9d6"/>';
      muzzle = '<ellipse cx="80" cy="86" rx="5" ry="4" fill="#d8857f"/><path d="M74 94q6 4 12 0" fill="none" stroke="#8d5f4d" stroke-width="2.5"/>';
      whiskers = '<path d="m60 90-20-3m20 9-18 3m58-9 20-3m-20 9 18 3" fill="none" stroke="#9e8070" stroke-width="2" stroke-linecap="round"/>';
    }
    const body = kind === 'sheep'
      ? `<g fill="${fur}"><ellipse cx="80" cy="134" rx="39" ry="36"/><circle cx="49" cy="120" r="14"/><circle cx="45" cy="140" r="14"/><circle cx="57" cy="159" r="14"/><circle cx="80" cy="164" r="14"/><circle cx="103" cy="159" r="14"/><circle cx="115" cy="140" r="14"/><circle cx="111" cy="120" r="14"/></g>`
      : `<ellipse cx="80" cy="134" rx="39" ry="38" fill="${fur}"/><ellipse cx="80" cy="140" rx="25" ry="27" fill="${cream}" opacity=".92"/>`;
    const bird = ['penguin','owl','parrot','toucan','flamingo','chicken','duck','eagle','peacock','swan'].includes(kind);
    const armLeft = bird
      ? `<path d="M55 113q-21 1-21 31 15 2 25-16Z" fill="${fur}"/>`
      : `<ellipse cx="46" cy="128" rx="12" ry="20" transform="rotate(24 46 128)" fill="${fur}"/><ellipse cx="43" cy="136" rx="6" ry="8" fill="${cream}" opacity=".7"/>`;
    const armRight = bird
      ? `<path d="M105 113q21 1 21 31-15 2-25-16Z" fill="${fur}"/>`
      : `<ellipse cx="114" cy="128" rx="12" ry="20" transform="rotate(-24 114 128)" fill="${fur}"/><ellipse cx="117" cy="136" rx="6" ry="8" fill="${cream}" opacity=".7"/>`;
    return {ears,mask,muzzle,whiskers,tail,body,armLeft,armRight,paws};
  }

  function html(avatarInteger,reaction='idle',streak=0) {
    if(!validId(avatarInteger))return pendingHTML();
    const avatar=avatarInteger;const variant=team(avatar),dressed=THEME==='hanukkah';
    const mood = knownReactions.has(reaction) ? reaction : 'idle';
    const count=candleCount(streak),hot=count>0;
    const kind = species[avatar % SPECIES];
    const fur = coatFor(avatar);
    const art = animalArt(kind,fur), kp = STYLE==='kavpop';
    const costume=dressed?costumeArt(variant):{tunic:'',head:'',shield:''},costumeName=dressed?(variant===0?'greek':'chashmonai'):'none';
    return `<span class="party-character${kp?' style-kavpop':''} costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true"${kp?` style="--kp-delay:-${(avatar*0.37%2).toFixed(2)}s"`:''}><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body"><g class="character-tail">${art.tail}</g><g class="character-feet" fill="${art.paws}"><ellipse cx="59" cy="171" rx="17" ry="9"/><ellipse cx="101" cy="171" rx="17" ry="9"/></g>${art.body}${costume.tunic}<g class="character-arm character-arm-left">${art.armLeft}</g><g class="character-arm character-arm-right">${art.armRight}${costume.shield}</g><g class="character-head">${art.ears}<ellipse cx="80" cy="73" rx="43" ry="38" fill="${fur}"/>${art.mask}${art.muzzle}${kp?kavpopFace(avatar,dressed):classicFace}${art.whiskers}${kp?kavpopMouths:classicMouths}${costume.head}</g></g><g class="character-excitement" fill="#e7b74b"><path d="m130 48 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM23 29l2-6 3 6 6 2-6 3-3 6-2-6-6-3Z"/><path d="M127 75h10M132 70v10" fill="none" stroke="#698cbc" stroke-width="3" stroke-linecap="round"/></g>${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${THEME==='animals'?flameArt(Math.min(99,Math.trunc(streak))):menorahArt(count)}</g>`:''}</svg></span>`;
  }
  globalThis.PartyCharacters = Object.freeze({html,describe,menorah,setup,get style(){return STYLE;},team:TEAM,teamOf:team,get count(){return COUNT;},get theme(){return THEME;}});
})();
