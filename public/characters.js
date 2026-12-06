'use strict';

// Original rounded party animals. Only bounded presentation choices enter SVG;
// names, provider identifiers and arbitrary text are never interpolated.
(() => {
  const species = ['bear','rabbit','cat','fox','penguin','sheep','elephant','zebra','giraffe','lion','rhino','owl','hippo','crocodile','tiger','panda','koala','frog','turtle','monkey','deer','parrot','toucan','flamingo'];
  const coats = ['#c99467','#f1dfc8','#e8b36b','#e89761','#526d91','#eee5d7','#a2b5d1','#faf5ec','#f2bb65','#edb369','#afbba9','#ba916d','#b69abf','#75ae79','#f0a352','#f7eee2','#a8a9bc','#94bc7d','#8bab70','#a87759','#c69a73','#72b89c','#566781','#f398ad'];
  const costumes = {en:['Greek soldier','Chashmonaim'],he:['חייל יווני','חשמונאים']};
  const speciesLabels = {en:['Bear','Rabbit','Cat','Fox','Penguin','Sheep','Elephant','Zebra','Giraffe','Lion','Rhino','Owl','Hippo','Crocodile','Tiger','Panda','Koala','Frog','Turtle','Monkey','Deer','Parrot','Toucan','Flamingo'],he:['דוב','ארנב','חתול','שועל','פינגווין','כבשה','פיל','זברה','ג׳ירפה','אריה','קרנף','ינשוף','היפופוטם','תנין','טיגריס','פנדה','קואלה','צפרדע','צב','קוף','אייל','תוכי','טוקן','פלמינגו']};
  const validId = id => Number.isInteger(id) && id >= 0 && id < 24;
  function describe(id,language='en') {
    const lang=language==='he'?'he':'en';
    if(!validId(id))return {id:null,code:null,species:null,label:lang==='he'?'\u05d1\u05d7\u05d9\u05e8\u05ea \u05d7\u05d9\u05d4':'Choose your animal'};
    const name=speciesLabels[lang][id],variant=Math.floor(id/12),costumeLabel=costumes[lang][variant];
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
    }
    const body = kind === 'sheep'
      ? `<g fill="${fur}"><ellipse cx="80" cy="134" rx="39" ry="36"/><circle cx="49" cy="120" r="14"/><circle cx="45" cy="140" r="14"/><circle cx="57" cy="159" r="14"/><circle cx="80" cy="164" r="14"/><circle cx="103" cy="159" r="14"/><circle cx="115" cy="140" r="14"/><circle cx="111" cy="120" r="14"/></g>`
      : `<ellipse cx="80" cy="134" rx="39" ry="38" fill="${fur}"/><ellipse cx="80" cy="140" rx="25" ry="27" fill="${cream}" opacity=".92"/>`;
    const bird = ['penguin','owl','parrot','toucan','flamingo'].includes(kind);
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
    const avatar=avatarInteger;const variant=Math.floor(avatar/12);
    const mood = knownReactions.has(reaction) ? reaction : 'idle';
    const count=candleCount(streak),hot=count>0;
    const kind = species[avatar];
    const fur = coats[avatar];
    const art = animalArt(kind,fur);
    const costume=costumeArt(variant),costumeName=variant===0?'greek':'chashmonai';
    return `<span class="party-character costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body">${art.tail}<g class="character-feet" fill="${art.paws}"><ellipse cx="59" cy="171" rx="17" ry="9"/><ellipse cx="101" cy="171" rx="17" ry="9"/></g>${art.body}${costume.tunic}<g class="character-arm character-arm-left">${art.armLeft}</g><g class="character-arm character-arm-right">${art.armRight}${costume.shield}</g><g class="character-head">${art.ears}<ellipse cx="80" cy="73" rx="43" ry="38" fill="${fur}"/>${art.mask}${art.muzzle}<ellipse cx="63" cy="72" rx="4" ry="5" fill="#433a49"/><ellipse cx="97" cy="72" rx="4" ry="5" fill="#433a49"/><circle cx="64" cy="70.7" r="1.3" fill="#fffdf6"/><circle cx="98" cy="70.7" r="1.3" fill="#fffdf6"/><ellipse cx="49" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/><ellipse cx="111" cy="85" rx="7" ry="4" fill="#e9a4ad" opacity=".5"/>${art.whiskers}<path class="character-mouth-neutral" d="M70 93q5 5 10 0 5 5 10 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/><path class="character-mouth-happy" d="M69 92q11 12 22 0" fill="none" stroke="#856473" stroke-width="2.8" stroke-linecap="round"/><path class="character-mouth-sad" d="M71 99q9-7 18 0" fill="none" stroke="#856473" stroke-width="2.4" stroke-linecap="round"/>${costume.head}</g></g><g class="character-excitement" fill="#e7b74b"><path d="m130 48 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM23 29l2-6 3 6 6 2-6 3-3 6-2-6-6-3Z"/><path d="M127 75h10M132 70v10" fill="none" stroke="#698cbc" stroke-width="3" stroke-linecap="round"/></g>${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${menorahArt(count)}</g>`:''}</svg></span>`;
  }
  globalThis.PartyCharacters = Object.freeze({html,describe,menorah});
})();
