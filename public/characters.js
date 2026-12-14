'use strict';

// Original rounded party animals. Only bounded presentation choices enter SVG;
// names, provider identifiers and arbitrary text are never interpolated.
(() => {
  // ids 0-24 wear Greek soldier costumes, 25-49 Maccabee costumes; every creature appears once.
  const species = ['bear','rabbit','cat','fox','penguin','sheep','elephant','zebra','giraffe','lion','rhino','owl','squirrel','hedgehog','raccoon','wolf','horse','cow','llama','goat','camel','kangaroo','mouse','seal','otter','hippo','crocodile','tiger','panda','koala','frog','turtle','monkey','deer','parrot','toucan','flamingo','chicken','duck','eagle','peacock','swan','bee','ladybug','butterfly','ant','dragonfly','beetle','snail','hamster'];
  const coats = ['#c99467','#f1dfc8','#e8b36b','#e89761','#526d91','#eee5d7','#a2b5d1','#faf5ec','#f2bb65','#edb369','#afbba9','#ba916d','#c9773f','#b8936d','#9a9aa6','#8e98a8','#a8714a','#f4efe8','#efe2c8','#e6dccb','#d8ad73','#c58b5c','#b9b4c4','#9fb2c4','#8a6149','#b69abf','#75ae79','#f0a352','#f7eee2','#a8a9bc','#94bc7d','#8bab70','#a87759','#c69a73','#72b89c','#566781','#f398ad','#fbf4e6','#f5d96b','#7a5a42','#3f7fb8','#fbfbff','#f2c43c','#e0483f','#b58fe0','#6b4a3a','#63b9c9','#4d8f6a','#d9c39a','#e7b27c'];
  const costumes = {en:['Greek soldier','Chashmonaim'],fr:['Soldat grec','Hasmonéens'],he:['חייל יווני','חשמונאים']};
  // French animal names, in species order (please have a native speaker review).
  const FRENCH = ["Ours", "Lapin", "Chat", "Renard", "Manchot", "Mouton", "Éléphant", "Zèbre", "Girafe", "Lion", "Rhinocéros", "Hibou", "Écureuil", "Hérisson", "Raton laveur", "Loup", "Cheval", "Vache", "Lama", "Chèvre", "Chameau", "Kangourou", "Souris", "Phoque", "Loutre", "Hippopotame", "Crocodile", "Tigre", "Panda", "Koala", "Grenouille", "Tortue", "Singe", "Cerf", "Perroquet", "Toucan", "Flamant rose", "Poule", "Canard", "Aigle", "Paon", "Cygne", "Abeille", "Coccinelle", "Papillon", "Fourmi", "Libellule", "Scarabée", "Escargot", "Hamster", "Panda roux", "Chien", "Caniche", "Teckel", "Dalmatien", "Husky", "Bouledogue", "Corgi", "Dingo", "Léopard", "Guépard", "Jaguar", "Lynx", "Panthère noire", "Panthère des neiges", "Caracal", "Serval", "Ours polaire", "Grizzli", "Paresseux", "Fourmilier", "Tatou", "Castor", "Tamia", "Taupe", "Chauve-souris", "Blaireau", "Mouffette", "Furet", "Suricate", "Hyène", "Chacal", "Renard polaire", "Fennec", "Gorille", "Orang-outan", "Chimpanzé", "Lémurien", "Babouin", "Mandrill", "Cochon d’Inde", "Chinchilla", "Porc-épic", "Capybara", "Rat", "Gerbille", "Âne", "Poney", "Bœuf", "Bison", "Buffle d’eau", "Yack", "Élan", "Renne", "Antilope", "Gazelle", "Bouquetin", "Oryx", "Okapi", "Alpaga", "Tapir", "Mammouth", "Daman des rochers", "Wombat", "Wallaby", "Diable de Tasmanie", "Quokka", "Pangolin", "Oryctérope", "Écureuil volant", "Morse", "Otarie", "Dauphin", "Baleine", "Orque", "Narval", "Lamantin", "Béluga", "Ornithorynque", "Pigeon", "Moineau", "Rouge-gorge", "Colibri", "Corbeau", "Pie", "Pic-vert", "Martin-pêcheur", "Huppe", "Cigogne", "Héron", "Pélican", "Mouette", "Macareux", "Autruche", "Émeu", "Kiwi", "Dinde", "Oie", "Caille", "Cacatoès", "Ara", "Inséparable", "Vautour", "Buse", "Faucon", "Condor", "Harfang des neiges", "Grue", "Canari", "Hirondelle", "Cardinal", "Serpent", "Cobra", "Lézard", "Caméléon", "Gecko", "Iguane", "Dragon de Komodo", "Tortue de mer", "Alligator", "T-rex", "Tricératops", "Stégosaure", "Axolotl", "Salamandre", "Crapaud", "Rainette", "Poisson rouge", "Poisson-clown", "Requin", "Pieuvre", "Calmar", "Crabe", "Étoile de mer", "Méduse", "Hippocampe", "Poisson-globe", "Raie", "Espadon", "Araignée", "Scorpion", "Sauterelle", "Grillon", "Luciole", "Chenille", "Papillon de nuit", "Ver", "Guêpe", "Mante religieuse", "Mille-pattes"];
  const speciesLabels = {en:['Bear','Rabbit','Cat','Fox','Penguin','Sheep','Elephant','Zebra','Giraffe','Lion','Rhino','Owl','Squirrel','Hedgehog','Raccoon','Wolf','Horse','Cow','Llama','Goat','Camel','Kangaroo','Mouse','Seal','Otter','Hippo','Crocodile','Tiger','Panda','Koala','Frog','Turtle','Monkey','Deer','Parrot','Toucan','Flamingo','Chicken','Duck','Eagle','Peacock','Swan','Bee','Ladybug','Butterfly','Ant','Dragonfly','Beetle','Snail','Hamster'],he:['דוב','ארנב','חתול','שועל','פינגווין','כבשה','פיל','זברה','ג׳ירפה','אריה','קרנף','ינשוף','סנאי','קיפוד','דביבון','זאב','סוס','פרה','לאמה','עז','גמל','קנגורו','עכבר','כלב ים','לוטרה','היפופוטם','תנין','טיגריס','פנדה','קואלה','צפרדע','צב','קוף','אייל','תוכי','טוקן','פלמינגו','תרנגולת','ברווז','נשר','טווס','ברבור','דבורה','פרת משה רבנו','פרפר','נמלה','שפירית','חיפושית','חילזון','אוגר']};
  // Up to 200 characters, each a different animal: the first 50 are the classic
  // set, 51-200 come from EXTRA below.
  // Theme 'hanukkah' (the default): 1-25 Greek soldiers, 26-50 Maccabees (and the
  // same split in each later group of 50). Theme 'animals': no costumes, no sides.
  const TEAM = 25, GROUP = 50, MAX = 200, SPECIES = 200;
  // Online pages start plain (no costumes) until the game says it is a Hanukkah game.
  let COUNT = 50, THEME = globalThis.KK_CLOUD ? 'animals' : 'hanukkah';
  // 'kavpop' (online site): bold mascot faces, sport headbands, idle animation.
  let STYLE = globalThis.KK_CLOUD ? 'kavpop' : 'classic';
  function setup({theme,count,style}={}) {
    if(style==='kavpop'||style==='classic')STYLE=style;
    if(theme==='hanukkah'||theme==='animals')THEME=theme;
    if(Number.isInteger(count)&&count>=1&&count<=MAX)COUNT=count;
  }
  const validId = id => Number.isInteger(id) && id >= 0 && id < MAX;
  const team = id => Math.floor((id % GROUP) / TEAM);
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
    const lang=language==='en'||language==='fr'?language:'he';
    if(!validId(id))return {id:null,code:null,species:null,label:lang==='he'?'\u05d1\u05d7\u05d9\u05e8\u05ea \u05d7\u05d9\u05d4':lang==='fr'?'Choisissez votre animal':'Choose your animal'};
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
  const knownReactions = new Set(['idle','fast','happy','sad','wrong']);

  // Species 51-200, drawn from shared parts in the KavPop! mascot style.
  // Each row: key, English, Hebrew, fur, ears, ear colour, muzzle, muzzle colour,
  // marking, marking colour, tail, tail colour, flags (b = bird wings, f = fins,
  // s = smooth head, no fur tufts).
  const EXTRA = [
    ['redpanda','Red panda','פנדה אדומה','#e9623d','pointy','#fbe8cf','snout','#fbe8cf','cheeks','#fbe8cf','striped','#8e2f1f',''],
    ['dog','Dog','כלב','#c98a4b','floppy','#8a5a33','snout','#f3dcc0','none','','long','#c98a4b',''],
    ['poodle','Poodle','פודל','#f4c2d4','floppy','#e7a3bd','snout','#fde8ef','fringe','#e7a3bd','puff','#e7a3bd',''],
    ['dachshund','Dachshund','תחש','#a65a2e','floppy','#6d3a1d','snout','#d8995f','none','','long','#a65a2e',''],
    ['dalmatian','Dalmatian','דלמטי','#fafafa','floppy','#2b2b33','snout','#ffffff','spots','#2b2b33','long','#fafafa',''],
    ['husky','Husky','האסקי','#7d8aa3','pointy','#f2f2f6','snout','#f7f7fb','facemask','#f7f7fb','bushy','#7d8aa3',''],
    ['bulldog','Bulldog','בולדוג','#d9a066','small','#b57a45','bignose','#f3d6b1','none','','puff','#d9a066',''],
    ['corgi','Corgi','קורגי','#e8913a','pointy','#fff3dc','snout','#fff3dc','blaze','#fff3dc','puff','#e8913a',''],
    ['dingo','Dingo','דינגו','#d69a55','pointy','#f6dcb8','snout','#f6dcb8','cheeks','#f6dcb8','bushy','#d69a55',''],
    ['leopard','Leopard','נמר','#f0b54a','small','#d18f2c','catnose','#fff3dc','rosettes','#5a3a1e','long','#f0b54a',''],
    ['cheetah','Cheetah','ברדלס','#f2c25a','small','#d9a43a','catnose','#fff3dc','spots','#3a2a1e','long','#f2c25a',''],
    ['jaguar','Jaguar','יגואר','#e0a23e','small','#c4862a','catnose','#fff0d6','rosettes','#4a2e18','long','#e0a23e',''],
    ['lynx','Lynx','לינקס','#c9a27a','tufted','#3a2a1e','catnose','#f3e3cc','cheeks','#f3e3cc','puff','#c9a27a',''],
    ['panther','Black panther','פנתר שחור','#3a3346','small','#4d4560','catnose','#5c536f','none','','long','#3a3346',''],
    ['snowleopard','Snow leopard','נמר שלג','#e8e6ee','small','#cfcbd9','catnose','#ffffff','rosettes','#6b6a7a','bushy','#e8e6ee',''],
    ['caracal','Caracal','קרקל','#d6995a','tufted','#3a2a1e','catnose','#f6e3c8','none','','long','#d6995a',''],
    ['serval','Serval','סרבל','#e9b85c','big','#e9b85c','catnose','#fff3dc','spots','#3a2a1e','long','#e9b85c',''],
    ['polarbear','Polar bear','דוב קוטב','#f4f4f8','round','#e3e3ee','snout','#ffffff','none','','puff','#f4f4f8',''],
    ['grizzly','Grizzly bear','דוב גריזלי','#8a5a3a','round','#6b4128','snout','#c99a6b','none','','puff','#8a5a3a',''],
    ['sloth','Sloth','עצלן','#b39a7c','none','','snout','#e8dcc5','patches','#6b5641','none','',''],
    ['anteater','Anteater','נמלן','#8b7d74','small','#6e625b','longsnout','#8b7d74','none','','bushy','#5e534d',''],
    ['armadillo','Armadillo','ארמדיל','#c7a58a','pointy','#b58f73','longsnout','#c7a58a','none','','shell','#a7836a','s'],
    ['beaver','Beaver','בונה','#9b6640','small','#7a4c2c','teeth','#e2c19f','none','','paddle','#5b4334',''],
    ['chipmunk','Chipmunk','צ׳יפמאנק','#c98450','small','#a8693a','catnose','#f6dcb8','stripes','#5a3a22','bushy','#c98450',''],
    ['mole','Mole','חפרפרת','#5c4e5a','none','','pignose','#f2a7b5','none','','thin','#f2a7b5',''],
    ['bat','Bat','עטלף','#6b5a7a','pointy','#f2a7b5','catnose','#8a7a9a','none','','wings','#4d3f5c',''],
    ['badger','Badger','גירית','#8a8896','small','#5a5866','snout','#ffffff','blaze','#ffffff','puff','#8a8896',''],
    ['skunk','Skunk','בואש','#3a3346','small','#3a3346','snout','#ffffff','blaze','#ffffff','bushy','#3a3346',''],
    ['ferret','Ferret','חמוס','#e2c7a2','small','#c4a882','snout','#fff3dc','bandit','#6b5641','long','#c4a882',''],
    ['meerkat','Meerkat','סוריקטה','#d4b48a','small','#b8986e','catnose','#f3e3cc','patches','#6b5641','thin','#b8986e',''],
    ['hyena','Hyena','צבוע','#c9a46a','round','#8a6a40','snout','#6b5641','spots','#6b5641','bushy','#8a6a40',''],
    ['jackal','Jackal','תן','#c9935a','pointy','#f3dcc0','snout','#f3dcc0','cheeks','#f3dcc0','bushy','#c9935a',''],
    ['arcticfox','Arctic fox','שועל ארקטי','#f4f6fb','pointy','#dfe6f2','snout','#ffffff','none','','bushy','#f4f6fb',''],
    ['fennec','Fennec fox','פנק','#f0cc8a','bigpointy','#f9e2c0','snout','#fff3dc','none','','bushy','#f0cc8a',''],
    ['gorilla','Gorilla','גורילה','#4a4552','small','#4a4552','bignose','#8a8296','face','#8a8296','none','',''],
    ['orangutan','Orangutan','אורנגאוטן','#d2692e','small','#b4561f','none','','face','#e8a777','none','',''],
    ['chimp','Chimpanzee','שימפנזה','#5a4638','round','#e8b894','none','','face','#e8b894','none','',''],
    ['lemur','Lemur','למור','#a7a5b5','pointy','#ffffff','dot','','patches','#3a3346','striped','#3a3346',''],
    ['baboon','Baboon','בבון','#a98d6a','small','#8a704f','longsnout','#e27a8a','none','','thin','#a98d6a',''],
    ['mandrill','Mandrill','מנדריל','#6a6070','small','#4f4757','longsnout','#d94f5c','cheekstripes','#4f8fd9','none','',''],
    ['guineapig','Guinea pig','שרקן','#e0a070','small','#c4844f','catnose','#fff3dc','cap','#fff3dc','none','',''],
    ['chinchilla','Chinchilla','צ׳ינצ׳ילה','#b8b6c4','big','#e8c4d0','catnose','#ffffff','cheeks','#e4e2ec','bushy','#b8b6c4',''],
    ['porcupine','Porcupine','דורבן','#7a6250','spikes','#d9c5a8','snout','#a88a72','none','','puff','#7a6250',''],
    ['capybara','Capybara','קפיברה','#a5754a','small','#8a5f3a','bignose','#8a5f3a','none','','none','',''],
    ['rat','Rat','חולדה','#9b9aa8','big','#f2a7b5','catnose','#e4e3ec','none','','thin','#f2a7b5',''],
    ['gerbil','Gerbil','גרביל','#e4b07a','round','#f2c4a0','catnose','#fff3dc','cheeks','#fff3dc','thin','#e4b07a',''],
    ['donkey','Donkey','חמור','#9a94a3','long','#9a94a3','bignose','#d8d4de','fringe','#5a5466','tuft','#5a5466',''],
    ['pony','Pony','פוני','#e7b6d6','pointy','#f6d6ea','bignose','#f6d6ea','fringe','#9b6fd6','tuft','#9b6fd6',''],
    ['ox','Ox','שור','#c9773f','horns','#efe6d6','bignose','#e8c9a8','blaze','#ffffff','tuft','#8a4f2a',''],
    ['bison','Bison','ביזון','#6b4a34','horns','#e8dcc5','bignose','#4a3324','fringe','#4a3324','tuft','#4a3324',''],
    ['buffalo','Water buffalo','תאו','#5a5866','curlhorns','#cfc8d6','bignose','#76738a','none','','tuft','#3a3846',''],
    ['yak','Yak','יאק','#4e4040','horns','#efe6d6','bignose','#6e5e5e','fringe','#2e2424','bushy','#4e4040',''],
    ['moose','Moose','מוס','#7a5232','antlers','#d8b98a','bignose','#5e3e24','none','','puff','#7a5232',''],
    ['reindeer','Reindeer','אייל הצפון','#a7774f','antlers','#e8d3b0','rednose','#e8d3b0','cheeks','#f3e3cc','puff','#ffffff',''],
    ['antelope','Antelope','אנטילופה','#c98d52','straighthorns','#4a3324','snout','#f3e3cc','cheeks','#f3e3cc','puff','#c98d52',''],
    ['gazelle','Gazelle','צבי','#d9a868','straighthorns','#5a4030','snout','#f6e6cc','tearline','#4a3324','puff','#d9a868',''],
    ['ibex','Ibex','יעל','#b38a62','curlhorns','#7a6450','snout','#d8c0a0','none','','puff','#b38a62',''],
    ['oryx','Oryx','ראם','#eee6da','straighthorns','#3a3346','snout','#ffffff','bandit','#3a3346','tuft','#3a3346',''],
    ['okapi','Okapi','אוקפי','#6b3e3a','pointy','#e8dcc5','bignose','#e8dcc5','none','','thin','#6b3e3a',''],
    ['alpaca','Alpaca','אלפקה','#f4e1c4','long','#f4e1c4','snout','#fff6ea','fringe','#fff6ea','puff','#f4e1c4',''],
    ['tapir','Tapir','טפיר','#4a4552','round','#ffffff','trunkish','#4a4552','none','','none','','s'],
    ['mammoth','Mammoth','ממותה','#8a5a3a','big','#6b4128','trunk','#8a5a3a','fringe','#6b4128','thin','#6b4128',''],
    ['hyrax','Rock hyrax','שפן סלעים','#9c7b5c','small','#7c5f44','snout','#c4a688','none','','none','',''],
    ['wombat','Wombat','וומבט','#8a7a6a','small','#6c5e50','bignose','#5c4e44','none','','none','',''],
    ['wallaby','Wallaby','ולבי','#b08a6a','long','#e8c4b0','snout','#f3e3cc','none','','long','#b08a6a',''],
    ['tasdevil','Tasmanian devil','שטן טסמני','#3a3036','round','#f2a7b5','snout','#4d3f44','collar','#ffffff','long','#3a3036',''],
    ['quokka','Quokka','קווקה','#a9805c','round','#8a6444','snout','#d8b898','cheeks','#d8b898','none','',''],
    ['pangolin','Pangolin','פנגולין','#b58a5c','none','','longsnout','#d8b088','scales','#8f6a44','spiky','#8f6a44','s'],
    ['aardvark','Aardvark','שנבוב','#c9a08a','long','#e2a7a5','longsnout','#c9a08a','none','','long','#c9a08a',''],
    ['flysquirrel','Flying squirrel','סנאי מעופף','#a48a72','small','#86705a','catnose','#f3e3cc','cheeks','#f3e3cc','bushy','#a48a72',''],
    ['walrus','Walrus','ניבתן','#a8775a','none','','tusks','#c99a7a','none','','none','','fs'],
    ['sealion','Sea lion','אריה ים','#6b5a54','none','','snout','#8a7a74','none','','none','','fs'],
    ['dolphin','Dolphin','דולפין','#7fa6d6','fin','#6a90c4','bottlenose','#a8c4e6','lowerface','#d8e6f6','fish','#6a90c4','fs'],
    ['whale','Whale','לוויתן','#4f7ec2','spout','#8fd3ff','none','','lowerface','#cfe0f5','fish','#3f6eb2','fs'],
    ['orca','Orca','קטלן','#2e2e3a','fin','#2e2e3a','none','','eyespot','#ffffff','fish','#2e2e3a','fs'],
    ['narwhal','Narwhal','נרוול','#8fa3c4','horn','#f4ecd8','none','','spots','#6c80a3','fish','#7f93b4','fs'],
    ['manatee','Manatee','פרת ים','#9aa3ad','none','','bignose','#b8c0c8','none','','paddle','#8a939d','fs'],
    ['beluga','Beluga','בלוגה','#eef2f8','none','','bottlenose','#ffffff','none','','fish','#dfe6f0','fs'],
    ['platypus','Platypus','ברווזן','#8a6040','none','','duckbill','#3a3346','none','','paddle','#6a4a30','s'],
    ['pigeon','Pigeon','יונה','#9aa3b8','none','','beak','#e8a05a','collar','#7ac0a8','fan','#7d869c','bs'],
    ['sparrow','Sparrow','דרור','#b08a62','none','','beak','#6b5641','cap','#7a5a3e','fan','#8a6a48','bs'],
    ['robin','Robin','אדום החזה','#8a7a6a','none','','beak','#4a4040','lowerface','#ef7a4a','fan','#6a5a4a','bs'],
    ['hummingbird','Hummingbird','יונק דבש','#3fc79a','none','','needle','#3a3346','lowerface','#e83a6a','fan','#2fa77a','bs'],
    ['crow','Crow','עורב','#3a3442','none','','beak','#2a2430','none','','fan','#2a2430','bs'],
    ['magpie','Magpie','עקעק','#2e2e3a','none','','beak','#2e2e3a','lowerface','#ffffff','fan','#3b5bd9','bs'],
    ['woodpecker','Woodpecker','נקר','#2e2e3a','crest','#e8383a','needle','#cfc8d6','lowerface','#ffffff','fan','#2e2e3a','bs'],
    ['kingfisher','Kingfisher','שלדג','#2f8fd6','none','','needle','#2e2e3a','lowerface','#f08a3a','fan','#1f6fb6','bs'],
    ['hoopoe','Hoopoe','דוכיפת','#e7a868','crest','#e7a868','needle','#3a3346','none','','fan','#3a3346','bs'],
    ['stork','Stork','חסידה','#f6f6fa','none','','longbeak','#e8503a','none','','fan','#2e2e3a','bs'],
    ['heron','Heron','אנפה','#9fb0c8','crest','#3a3346','longbeak','#e8b43a','none','','fan','#8090a8','bs'],
    ['pelican','Pelican','שקנאי','#f4f4f8','none','','pouch','#f2b84a','none','','fan','#d8d8e4','bs'],
    ['seagull','Seagull','שחף','#f6f8fc','none','','beak','#f2c43a','none','','fan','#a9b4c8','bs'],
    ['puffin','Puffin','פאפין','#2e2e3a','none','','bigbeak','#f07a3a','face','#ffffff','fan','#2e2e3a','bs'],
    ['ostrich','Ostrich','יען','#4a4048','crest','#8a7a80','beak','#f2c4a0','none','','fan','#ffffff','bs'],
    ['emu','Emu','אמו','#7a6a5a','crest','#5a4a3a','beak','#3a3346','none','','fan','#5a4a3a','bs'],
    ['kiwi','Kiwi','קיווי','#8a6a48','none','','needle','#e8d8b8','none','','none','','bs'],
    ['turkey','Turkey','תרנגול הודו','#7a5a42','none','','beak','#e8b43a','wattle','#e8383a','bigfan','#c47a3a','bs'],
    ['goose','Goose','אווז','#f4f4f8','none','','beak','#f28a2a','none','','fan','#e2e2ec','bs'],
    ['quail','Quail','שליו','#a88a6a','plume','#3a3346','beak','#3a3346','spots','#6b5641','fan','#8a6c4e','bs'],
    ['cockatoo','Cockatoo','קקדו','#f6f6fa','crest','#f2d43a','hookbeak','#4a4552','none','','fan','#e8e8f2','bs'],
    ['macaw','Macaw','מקאו','#e8383a','none','','hookbeak','#2e2e3a','face','#ffffff','fan','#2f8fd6','bs'],
    ['lovebird','Lovebird','אגפורניס','#7ad06a','none','','hookbeak','#e8503a','face','#f28a3a','fan','#5ab04a','bs'],
    ['vulture','Vulture','עוזנייה','#6a5a52','fringe','#efe6d6','hookbeak','#e8d8b8','face','#e8a7a5','fan','#4a3a32','bs'],
    ['hawk','Hawk','נץ','#a8774f','none','','hookbeak','#f2c43a','lowerface','#f3e3cc','fan','#8a5f3a','bs'],
    ['falcon','Falcon','בז','#6c7a96','none','','hookbeak','#f2c43a','tearline','#2e2e3a','fan','#5a6884','bs'],
    ['condor','Condor','קונדור','#2e2e3a','collar','#ffffff','hookbeak','#e8a7a5','face','#e8a7a5','fan','#2e2e3a','bs'],
    ['snowyowl','Snowy owl','ינשוף שלג','#f6f6fa','none','','beak','#3a3346','spots','#3a3346','fan','#e2e2ec','bs'],
    ['crane','Crane','עגור','#e6e8ee','crest','#e8383a','longbeak','#4a4552','none','','fan','#3a3346','bs'],
    ['canary','Canary','קנרית','#f8d93a','none','','beak','#f2a24a','none','','fan','#e8c42a','bs'],
    ['swallow','Swallow','סנונית','#2d4b8a','none','','beak','#2e2e3a','lowerface','#ffffff','forked','#2d4b8a','bs'],
    ['cardinal','Cardinal','קרדינל','#e8383a','crest','#e8383a','beak','#f2a24a','bandit','#2e2e3a','fan','#c42a2a','bs'],
    ['snake','Snake','נחש','#6fbf5a','none','','dot','','spots','#3f8f3a','long','#6fbf5a','s'],
    ['cobra','Cobra','קוברה','#d9a84a','hood','#c4943a','dot','','none','','long','#d9a84a','s'],
    ['lizard','Lizard','לטאה','#8fbf4a','none','','reptile','#8fbf4a','spots','#6a9a2a','long','#8fbf4a','s'],
    ['chameleon','Chameleon','זיקית','#7ad06a','fin','#5ab04a','none','','stripes','#f2d43a','curly','#7ad06a','s'],
    ['gecko','Gecko','שממית','#f2c46a','none','','none','','spots','#e8903a','long','#f2c46a','s'],
    ['iguana','Iguana','איגואנה','#5ab07a','spikes','#3f8f5a','reptile','#5ab07a','none','','long','#5ab07a','s'],
    ['komodo','Komodo dragon','דרקון קומודו','#8a8a6a','none','','reptile','#8a8a6a','spots','#6a6a4a','long','#8a8a6a','s'],
    ['seaturtle','Sea turtle','צב ים','#6fc0a0','none','','beak','#5aa08a','spots','#4a9a7a','shell','#3f7a5a','fs'],
    ['alligator','Alligator','אליגטור','#4f8a4a','none','','reptile','#4f8a4a','none','','spiky','#3f7a3a','s'],
    ['trex','T-rex','טירנוזאורוס','#e8783a','spikes','#c45a2a','reptile','#e8783a','stripes','#c45a2a','spiky','#e8783a','s'],
    ['triceratops','Triceratops','טריצרטופס','#8a7ad0','frill','#6a5ab0','beak','#e8dcc5','none','','spiky','#8a7ad0','s'],
    ['stegosaurus','Stegosaurus','סטגוזאורוס','#7ab05a','spikes','#e8903a','none','','spots','#5a903a','spiky','#7ab05a','s'],
    ['axolotl','Axolotl','אקסולוטל','#f6a8c4','gills','#e8508a','none','','none','','long','#f6a8c4','s'],
    ['salamander','Salamander','סלמנדרה','#2e2e3a','none','','none','','spots','#f2c43a','long','#2e2e3a','s'],
    ['toad','Toad','קרפדה','#a8955a','none','','none','','spots','#7a6a3a','none','','s'],
    ['treefrog','Tree frog','צפרדע עצים','#5ad06a','none','','none','','lowerface','#e8f8c0','none','','s'],
    ['goldfish','Goldfish','דג זהב','#f8913a','fin','#ffb35a','none','','lowerface','#ffd08a','fish','#ffb35a','fs'],
    ['clownfish','Clownfish','דג ליצן','#f8783a','fin','#2e2e3a','none','','bands','#ffffff','fish','#f8783a','fs'],
    ['shark','Shark','כריש','#8a9ab8','fin','#7a8aa8','none','','lowerface','#ffffff','fish','#7a8aa8','fs'],
    ['octopus','Octopus','תמנון','#e8588a','none','','none','','spots','#c43a6a','tentacles','#e8588a','s'],
    ['squid','Squid','דיונון','#f29a8a','mantle','#f29a8a','none','','none','','tentacles','#f29a8a','s'],
    ['crab','Crab','סרטן','#e8503a','stalks','#e8503a','none','','none','','legs','#c43a2a','s'],
    ['starfish','Starfish','כוכב ים','#f2a03a','star','#f2a03a','none','','spots','#d8802a','none','','s'],
    ['jellyfish','Jellyfish','מדוזה','#c8a8f2','bell','#b08ae6','none','','none','','tentacles','#c8a8f2','s'],
    ['seahorse','Seahorse','סוסון ים','#f2c43a','fin','#e8a03a','longsnout','#f2c43a','none','','curly','#f2c43a','s'],
    ['pufferfish','Pufferfish','אבו נפחא','#f2d07a','spikes','#c4a04a','none','','spots','#c4a04a','fish','#e8c06a','fs'],
    ['stingray','Stingray','טריגון','#8aa0b0','none','','none','','spots','#6a8090','thin','#6a8090','fs'],
    ['swordfish','Swordfish','דג חרב','#4f6fb0','fin','#3f5fa0','sword','#cfd6e6','lowerface','#cfe0f5','fish','#3f5fa0','fs'],
    ['spider','Spider','עכביש','#4a3f5a','none','','none','','none','','legs','#3a3046','s'],
    ['scorpion','Scorpion','עקרב','#d09a4a','none','','none','','none','','stinger','#b07a2a','s'],
    ['grasshopper','Grasshopper','חגב','#8ad04a','antennae','#5aa03a','none','','none','','wings','#6ab03a','s'],
    ['cricket','Cricket','צרצר','#6a5a3a','antennae','#4a3a2a','none','','none','','wings','#5a4a2a','s'],
    ['firefly','Firefly','גחלילית','#3a3346','antennae','#3a3346','none','','none','','glow','#f8e04a','s'],
    ['caterpillar','Caterpillar','זחל','#9ad04a','antennae','#5a8a2a','none','','spots','#f2d43a','segments','#7ab03a','s'],
    ['moth','Moth','עש','#c8b8a0','antennae','#8a7a60','none','','fringe','#e8dcc8','wings','#b8a890','s'],
    ['worm','Worm','תולעת','#f2a0a8','none','','none','','none','','segments','#e8909a','s'],
    ['wasp','Wasp','צרעה','#f2c43a','antennae','#2e2e3a','none','','stripes','#2e2e3a','wings','#dfefff','s'],
    ['mantis','Praying mantis','גמל שלמה','#9ad05a','antennae','#6aa03a','none','','none','','wings','#bfe8a0','s'],
    ['centipede','Centipede','נדל','#c46a3a','antennae','#8a4a2a','none','','none','','legs','#a45a2a','s'],
  ];

  const EAR_INNER='#f2b8c4', NOSE='#3b2a33';
  const mirror=(d)=>`<g>${d}</g><g transform="translate(160 0) scale(-1 1)">${d}</g>`;
  const EARS={
    none:()=>'',
    round:(c,i)=>mirror(`<circle cx="47" cy="43" r="16" fill="${c}"/><circle cx="47" cy="43" r="8" fill="${i||EAR_INNER}"/>`),
    small:(c,i)=>mirror(`<circle cx="50" cy="42" r="11" fill="${i||c}"/>`),
    big:(c,i)=>mirror(`<circle cx="40" cy="50" r="22" fill="${c}"/><circle cx="40" cy="50" r="13" fill="${EAR_INNER}"/>`),
    pointy:(c,i)=>mirror(`<path d="M42 66 36 20q1-8 9-4l28 26Z" fill="FUR"/><path d="M46 52 43 29l17 14Z" fill="${i||EAR_INNER}"/>`),
    bigpointy:(c,i)=>mirror(`<path d="M44 70 22 8q2-8 10-4l40 38Z" fill="FUR"/><path d="M45 56 31 18l26 24Z" fill="${i||EAR_INNER}"/>`),
    tufted:(c,i)=>mirror(`<path d="M42 66 36 20q1-8 9-4l28 26Z" fill="FUR"/><path d="M46 52 43 29l17 14Z" fill="${EAR_INNER}"/><path d="M39 19 35 4" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`),
    tall:(c,i)=>mirror(`<ellipse cx="60" cy="24" rx="12" ry="27" transform="rotate(-10 60 24)" fill="FUR"/><ellipse cx="60" cy="24" rx="6" ry="19" transform="rotate(-10 60 24)" fill="${i||EAR_INNER}"/>`),
    long:(c,i)=>mirror(`<ellipse cx="54" cy="24" rx="9" ry="25" transform="rotate(-20 54 24)" fill="${c}"/><ellipse cx="54" cy="25" rx="4" ry="16" transform="rotate(-20 54 25)" fill="${i==='FUR'?EAR_INNER:EAR_INNER}"/>`),
    floppy:()=>'',
    horns:(c)=>mirror(`<ellipse cx="36" cy="58" rx="13" ry="7" transform="rotate(-20 36 58)" fill="FUR"/><path d="M58 40q-6-20 6-30" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`),
    curlhorns:(c)=>mirror(`<ellipse cx="36" cy="60" rx="12" ry="7" transform="rotate(-20 36 60)" fill="FUR"/><path d="M60 38q-24-14-32 6-4 16 10 16 10-2 6-12" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`),
    straighthorns:(c)=>mirror(`<ellipse cx="38" cy="56" rx="12" ry="7" transform="rotate(-25 38 56)" fill="FUR"/><path d="M64 38 52 2" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`),
    antlers:(c)=>mirror(`<ellipse cx="36" cy="58" rx="12" ry="7" transform="rotate(-20 36 58)" fill="FUR"/><path d="M60 40 46 10m-4 16-16-6m22-4-4-12" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`),
    antennae:(c)=>mirror(`<path d="M66 40Q58 20 46 16" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><circle cx="46" cy="16" r="6" fill="${c}"/>`),
    stalks:(c)=>mirror(`<path d="M64 42V16" stroke="${c}" stroke-width="7" stroke-linecap="round"/><circle cx="64" cy="14" r="9" fill="#fff"/><circle cx="64" cy="14" r="4.5" fill="#1a0a24"/>`),
    crest:(c)=>`<g fill="${c}"><ellipse cx="80" cy="22" rx="7" ry="18"/><ellipse cx="68" cy="26" rx="6" ry="15" transform="rotate(-25 68 26)"/><ellipse cx="92" cy="26" rx="6" ry="15" transform="rotate(25 92 26)"/></g>`,
    plume:(c)=>`<path d="M80 38q-4-24 10-30" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><ellipse cx="91" cy="8" rx="7" ry="5" fill="${c}"/>`,
    fin:(c)=>`<path d="M58 40q14-36 40-34-10 14-8 34Z" fill="${c}"/>`,
    spikes:(c)=>`<path d="M44 52 42 26l14 14 6-24 10 20 8-24 8 24 10-20 6 24 14-14-2 26Z" fill="${c}"/>`,
    hood:(c)=>`<ellipse cx="80" cy="82" rx="60" ry="48" fill="${c}"/>`,
    frill:(c)=>`<path d="M16 78a64 58 0 0 1 128 0Z" fill="${c}"/><g fill="#efe6d6"><path d="M62 40 54 8l16 26Z"/><path d="M98 40l8-32-16 26Z"/></g>`,
    gills:(c)=>mirror(`<path d="M42 56 18 44m24 22-26 2m26 10L20 90" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`),
    mantle:(c)=>`<path d="M44 52 80 -4l36 56Z" fill="${c}"/>`,
    star:(c)=>`<path d="m80-2 14 40 42 2-34 24 14 40-36-26-36 26 14-40-34-24 42-2Z" fill="${c}"/>`,
    bell:(c)=>`<path d="M24 80q0-70 56-70t56 70q-56-14-112 0Z" fill="${c}"/>`,
    spout:(c)=>`<g fill="${c}"><path d="M80 30q-10-14-4-28 4 10 4 28 0-18 4-28 6 14-4 28"/><circle cx="64" cy="6" r="4"/><circle cx="96" cy="6" r="4"/></g>`,
    horn:(c)=>`<path d="M74 40 80-14l6 54Z" fill="${c}"/><path d="m76 26 8-4m-7-8 6-3m-5-8 4-2" stroke="#c9b88f" stroke-width="2"/>`,
    collar:(c)=>'',
  };
  const MUZZLES={
    none:()=>'',
    snout:(c)=>`<ellipse cx="80" cy="89" rx="21" ry="15" fill="${c}"/><ellipse cx="80" cy="82" rx="7" ry="5" fill="${NOSE}"/>`,
    rednose:(c)=>`<ellipse cx="80" cy="89" rx="21" ry="15" fill="${c}"/><circle cx="80" cy="82" r="7" fill="#e8383a"/>`,
    teeth:(c)=>`<ellipse cx="80" cy="89" rx="21" ry="15" fill="${c}"/><ellipse cx="80" cy="82" rx="7" ry="5" fill="${NOSE}"/><path d="M75 100h10v9h-10Z" fill="#fff"/>`,
    catnose:(c)=>`<ellipse cx="71" cy="89" rx="12" ry="10" fill="${c}"/><ellipse cx="89" cy="89" rx="12" ry="10" fill="${c}"/><path d="M75 81q5-3 10 0l-5 6Z" fill="#e88a9a"/>`,
    bignose:(c)=>`<ellipse cx="80" cy="93" rx="27" ry="18" fill="${c}"/><g fill="${NOSE}"><ellipse cx="71" cy="88" rx="3.5" ry="4.5"/><ellipse cx="89" cy="88" rx="3.5" ry="4.5"/></g>`,
    dot:()=>`<ellipse cx="80" cy="84" rx="4" ry="3" fill="${NOSE}"/>`,
    pignose:(c)=>`<ellipse cx="80" cy="86" rx="11" ry="8" fill="${c}"/><g fill="#8a4a5a"><circle cx="76" cy="86" r="2"/><circle cx="84" cy="86" r="2"/></g>`,
    beak:(c)=>`<path d="M70 82q10-8 20 0l-10 13Z" fill="${c}"/>`,
    needle:(c)=>`<path d="M74 82q6-4 12 0L80 112Z" fill="${c}"/>`,
    longbeak:(c)=>`<path d="M70 80q10-6 20 0l-6 34q-4 4-8 0Z" fill="${c}"/>`,
    hookbeak:(c)=>`<path d="M68 80q12-12 24 0 0 14-12 20 6-8 0-12-8 0-12-8Z" fill="${c}"/>`,
    bigbeak:(c)=>`<path d="M66 82q14-12 28 0l-14 20Z" fill="${c}"/><path d="M70 88h20" stroke="#f2c43a" stroke-width="3"/>`,
    pouch:(c)=>`<path d="M70 80q10-6 20 0l-2 12q-8 26-8 26t-8-26Z" fill="${c}"/>`,
    duckbill:(c)=>`<ellipse cx="80" cy="92" rx="22" ry="11" fill="${c}"/>`,
    trunk:(c)=>`<path d="M80 80v30q0 18 14 16" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round"/><g fill="#f6efe2"><path d="M64 96q-10 14-2 22 2-10 8-14Z"/><path d="M96 96q10 14 2 22-2-10-8-14Z"/></g>`,
    trunkish:(c)=>`<path d="M80 80v18" stroke="${c}" stroke-width="16" stroke-linecap="round"/>`,
    longsnout:(c)=>`<path d="M70 80q10-4 20 0l-3 30q-7 5-14 0Z" fill="${c}"/><ellipse cx="80" cy="110" rx="5" ry="3" fill="${NOSE}"/>`,
    reptile:(c)=>`<ellipse cx="80" cy="92" rx="30" ry="15" fill="${c}"/><g fill="${NOSE}"><circle cx="72" cy="86" r="2"/><circle cx="88" cy="86" r="2"/></g>`,
    tusks:(c)=>`<ellipse cx="70" cy="90" rx="14" ry="11" fill="${c}"/><ellipse cx="90" cy="90" rx="14" ry="11" fill="${c}"/><g fill="#fff6e6"><path d="M68 98q-2 20 4 26 2-14 2-26Z"/><path d="M92 98q2 20-4 26-2-14-2-26Z"/></g>`,
    bottlenose:(c)=>`<ellipse cx="80" cy="92" rx="20" ry="11" fill="${c}"/>`,
    sword:(c)=>`<path d="M74 84h12L80 132Z" fill="${c}"/>`,
  };
  const MARKS={
    none:()=>'',
    cheeks:(c)=>`<ellipse cx="48" cy="92" rx="15" ry="12" fill="${c}"/><ellipse cx="112" cy="92" rx="15" ry="12" fill="${c}"/>`,
    stripes:(c)=>`<path d="M66 40l4 12M80 37v13M94 40l-4 12M40 70l12 2m-12 8 12-1m68-9-12 2m12 8-12-1" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
    spots:(c)=>`<g fill="${c}"><circle cx="58" cy="50" r="4"/><circle cx="100" cy="46" r="5"/><circle cx="46" cy="76" r="3.5"/><circle cx="114" cy="78" r="4"/><circle cx="82" cy="44" r="3"/></g>`,
    rosettes:(c)=>`<g fill="none" stroke="${c}" stroke-width="3"><circle cx="58" cy="50" r="5"/><circle cx="100" cy="46" r="5.5"/><circle cx="46" cy="78" r="4.5"/><circle cx="114" cy="78" r="4.5"/><circle cx="82" cy="42" r="4"/></g>`,
    patches:(c)=>`<ellipse cx="63" cy="75" rx="13" ry="11" transform="rotate(-20 63 75)" fill="${c}"/><ellipse cx="97" cy="75" rx="13" ry="11" transform="rotate(20 97 75)" fill="${c}"/>`,
    bandit:(c)=>`<path d="M40 68q40-14 80 0v14q-40-12-80 0Z" fill="${c}"/>`,
    blaze:(c)=>`<path d="M74 36q6-2 12 0l-1 50h-10Z" fill="${c}"/>`,
    lowerface:(c)=>`<path d="M40 82q40 40 80 0-6 28-40 29-34-1-40-29Z" fill="${c}"/>`,
    cap:(c)=>`<path d="M42 60q38-40 76 0-38-14-76 0Z" fill="${c}"/>`,
    facemask:(c)=>`<path d="M80 50q-12 0-18 14-14 2-20 20 10 24 38 26 28-2 38-26-6-18-20-20-6-14-18-14Z" fill="${c}"/>`,
    tearline:(c)=>`<path d="M62 82 56 100M98 82l6 18" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
    face:(c)=>`<ellipse cx="80" cy="82" rx="31" ry="27" fill="${c}"/>`,
    fringe:(c)=>`<path d="M54 48q6-18 18-10 6-14 16-4 10-10 16 6 10 4 4 14-14-8-26-2-14-6-28-4Z" fill="${c}"/>`,
    wattle:(c)=>`<path d="M84 94q8 4 4 18-6 4-8-4Z" fill="${c}"/>`,
    bands:(c)=>`<path d="M60 38q-10 30 0 70h10q-8-36 0-70ZM96 38q8 34 0 70h-8q8-36-2-70Z" fill="${c}"/>`,
    eyespot:(c)=>`<ellipse cx="56" cy="62" rx="10" ry="6" fill="${c}"/><ellipse cx="104" cy="62" rx="10" ry="6" fill="${c}"/><path d="M44 90q36 26 72 0-4 20-36 20-32 0-36-20Z" fill="${c}"/>`,
    cheekstripes:(c)=>`<g stroke="${c}" stroke-width="4" stroke-linecap="round"><path d="M56 88v14M62 86v16M98 86v16M104 88v14"/></g>`,
    scales:(c)=>`<g fill="none" stroke="${c}" stroke-width="3"><path d="M52 52q6-6 12 0 6-6 12 0 6-6 12 0 6-6 12 0 6-6 12 0M46 64q6-6 12 0m44 0q6-6 12 0"/></g>`,
    collar:(c)=>`<path d="M44 104q36 16 72 0l-2 8q-34 14-68 0Z" fill="${c}"/>`,
  };
  const TAILS={
    none:()=>'',
    puff:(c)=>`<circle cx="116" cy="147" r="13" fill="${c}"/>`,
    long:(c)=>`<path d="M109 153q38 8 28-27" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`,
    thin:(c)=>`<path d="M109 156q40 8 30-30" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
    tuft:(c)=>`<path d="M109 156q30 4 28-22" fill="none" stroke="FUR" stroke-width="6" stroke-linecap="round"/><ellipse cx="137" cy="132" rx="7" ry="10" fill="${c}"/>`,
    bushy:(c)=>`<path d="M108 160q46-6 38-55-4-25-24-20 12 22-4 40-12 14-10 35Z" fill="${c}"/><path d="M126 90q12-6 18 8-6 4-14 2Z" fill="#fff6e6"/>`,
    striped:(c)=>`<path d="M106 162q44 0 40-48-2-26-22-24 12 24-4 44-12 14-14 28Z" fill="FUR"/><path d="M118 150q12-2 20-12M124 128q10-2 16-12M128 106q8 0 14-6" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`,
    curly:(c)=>`<path d="M108 158q34 6 30-20-4-14-16-10-8 6 0 12" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`,
    fish:(c)=>`<path d="M104 150q20-2 28-24 6 18 2 30 10 6 14 24-22-8-44-14Z" fill="${c}"/>`,
    fan:(c)=>`<g fill="${c}"><ellipse cx="116" cy="150" rx="8" ry="20" transform="rotate(40 116 150)"/><ellipse cx="122" cy="160" rx="8" ry="18" transform="rotate(70 122 160)"/></g>`,
    bigfan:(c)=>`<path d="M80 110 20 70q-6 30 10 50-20 0-24 24 30 10 74-34Zm0 0 60-40q6 30-10 50 20 0 24 24-30 10-74-34Z" fill="${c}"/>`,
    forked:(c)=>`<path d="M106 150l40-8-18 12 22 10Z" fill="${c}"/>`,
    paddle:(c)=>`<ellipse cx="124" cy="160" rx="22" ry="11" transform="rotate(-20 124 160)" fill="${c}"/><path d="m110 158 26-8m-22 16 26-8" stroke="#fff6e6" stroke-width="1.5" opacity=".5"/>`,
    spiky:(c)=>`<path d="M104 160q30 6 46-16l-12-2 6-10-12 2 2-10-12 6-4-8-6 12Z" fill="${c}"/>`,
    shell:(c)=>`<ellipse cx="80" cy="134" rx="48" ry="44" fill="${c}"/><path d="M48 120h64M44 140h72M58 104v60M80 92v84M102 104v60" stroke="#fff6e6" stroke-width="2" opacity=".35"/>`,
    wings:(c)=>`<g fill="${c}"><path d="M48 118Q4 82 6 130q10 26 40 6Z"/><path d="M112 118q44-36 42 12-10 26-40 6Z"/></g>`,
    stinger:(c)=>`<path d="M100 160q40-4 40-40 0-26-18-30" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/><path d="M122 90q-12-10-2-20 4 12 12 12Z" fill="#3a3346"/>`,
    legs:(c)=>`<g fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"><path d="M46 120 20 104m26 30-30 2m30 14-26 18M114 120l26-16m-26 30 30 2m-30 14 26 18"/></g>`,
    tentacles:(c)=>`<g fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"><path d="M52 160q-16 10-22 0M66 168q-6 16-18 14M94 168q6 16 18 14M108 160q16 10 22 0"/></g>`,
    segments:(c)=>`<g fill="${c}"><circle cx="112" cy="162" r="13"/><circle cx="132" cy="154" r="11"/><circle cx="146" cy="140" r="9"/></g>`,
    glow:(c)=>`<circle cx="80" cy="168" r="18" fill="${c}"/><circle cx="80" cy="168" r="26" fill="${c}" opacity=".35"/>`,
  };
  const EXTRA_BY_KEY=new Map(EXTRA.map(row=>[row[0],row]));
  for(const row of EXTRA){species.push(row[0]);coats.push(row[3]);speciesLabels.en.push(row[1]);speciesLabels.he.push(row[2]);}
  speciesLabels.fr=FRENCH;
  function extraArt(row,fur) {
    const [,, ,,ear,earC,muz,muzC,mark,markC,tailKind,tailC,flags]=row;
    const f=s=>s.replaceAll('FUR',fur);
    const floppy=ear==='floppy'?mirror(`<ellipse cx="37" cy="68" rx="12" ry="25" transform="rotate(18 37 68)" fill="${earC}"/>`):'';
    const collar=ear==='collar'?MARKS.collar(earC):'';
    const ears=f((EARS[ear]||EARS.none)(earC||fur,earC));
    const mask=(MARKS[mark]||MARKS.none)(markC)+floppy+collar;
    const muzzle=(MUZZLES[muz]||MUZZLES.none)(muzC||fur);
    const tail=f((TAILS[tailKind]||TAILS.none)(tailC||fur));
    return {ears,mask,muzzle,tail,bird:flags.includes('b'),fins:flags.includes('f'),smooth:flags.includes('s')};
  }

  function animalArt(kind,fur) {
    const cream = '#fff3dc';
    let ears = '', mask = '', muzzle = '', whiskers = '', tail = '';
    let paws = fur;
    const extra = EXTRA_BY_KEY.get(kind), x = extra ? extraArt(extra,fur) : null;
    if (x) ({ears,mask,muzzle,tail} = x);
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
    const bird = ['penguin','owl','parrot','toucan','flamingo','chicken','duck','eagle','peacock','swan'].includes(kind) || Boolean(x?.bird), fins = Boolean(x?.fins);
    const armLeft = fins
      ? `<path d="M56 116q-28 2-26 26 16 0 28-14Z" fill="${fur}"/>`
      : bird
      ? `<path d="M55 113q-21 1-21 31 15 2 25-16Z" fill="${fur}"/>`
      : `<ellipse cx="46" cy="128" rx="12" ry="20" transform="rotate(24 46 128)" fill="${fur}"/><ellipse cx="43" cy="136" rx="6" ry="8" fill="${cream}" opacity=".7"/>`;
    const armRight = fins
      ? `<path d="M104 116q28 2 26 26-16 0-28-14Z" fill="${fur}"/>`
      : bird
      ? `<path d="M105 113q21 1 21 31-15 2-25-16Z" fill="${fur}"/>`
      : `<ellipse cx="114" cy="128" rx="12" ry="20" transform="rotate(-24 114 128)" fill="${fur}"/><ellipse cx="117" cy="136" rx="6" ry="8" fill="${cream}" opacity=".7"/>`;
    return {ears,mask,muzzle,whiskers,tail,body,armLeft,armRight,paws};
  }

  // ---------------------------------------------------------------------------
  // KavPop! style (online site). Every animal is drawn as a "peeking bust" after
  // the red panda mascot: big head, paws resting on the bottom edge, tail curling
  // up behind, even plum outlines, flat fills with a shadow and a highlight tone.
  // Only numbers and fixed colours are interpolated; outlines are SVG strokes
  // inherited from the root group (plain shapes opt out with stroke="none").
  const INK='#1f0d1f', OW=2.4, CREAM='#fff1d8', PINK='#f7b3c2', MOUTH='#3a0f33', TONGUE='#ff6f8e', SHADE='#4a0b3a';
  const BANDS=['#ffc81f','#8b5cf6','#2fe0c8','#ff5c8a'];
  const ch=(h,i)=>parseInt(h.slice(1+i*2,3+i*2),16);
  const hex=v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');
  const mix=(a,b,t)=>'#'+[0,1,2].map(i=>hex(ch(a,i)*(1-t)+ch(b,i)*t)).join('');
  const lum=h=>(ch(h,0)*.299+ch(h,1)*.587+ch(h,2)*.114)/255;
  const dk=(h,t=.25)=>mix(h,'#3a1030',t), lt=(h,t=.4)=>mix(h,'#fff6e6',t);
  // The classic coats are soft pastels; the KavPop! look wants them a touch bolder.
  const vivid=h=>{const m=(ch(h,0)+ch(h,1)+ch(h,2))/3;return '#'+[0,1,2].map(i=>hex(m+(ch(h,i)-m)*1.16)).join('');};
  const o=(d,f,x='')=>`<path d="${d}" fill="${f}"${x}/>`;
  const n=(d,f,x='')=>`<path d="${d}" fill="${f}" stroke="none"${x}/>`;
  const ln=(d,c,w,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"${x}/>`;
  const ol=(d,c,w)=>ln(d,INK,w+OW*2)+ln(d,c,w);
  const rot=(r,x,y)=>r?` transform="rotate(${r} ${x} ${y})"`:'';
  const ci=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const cn=(x,y,r,f,e='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="none"${e}/>`;
  const el=(x,y,rx,ry,f,r)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${rot(r,x,y)}/>`;
  const en=(x,y,rx,ry,f,r)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" stroke="none"${rot(r,x,y)}/>`;
  const sh=d=>n(d,SHADE,' fill-opacity=".22"'), hl=d=>n(d,'#fff',' fill-opacity=".3"');
  const mir=s=>s?`${s}<g transform="matrix(-1 0 0 1 160 0)">${s}</g>`:'';
  const pt=(cx,cy,r,a)=>`${+(cx+r*Math.cos(a*Math.PI/180)).toFixed(1)} ${+(cy+r*Math.sin(a*Math.PI/180)).toFixed(1)}`;
  const arc=(cx,cy,r,a0,a1)=>`M${pt(cx,cy,r,a0)}A${r} ${r} 0 ${Math.abs(a1-a0)>180?1:0} ${a1<a0?0:1} ${pt(cx,cy,r,a1)}`;
  // Scalloped (soft) or zigzag (spiky) edge around a centre, between two angles.
  const fringe=(cx,cy,r0,r1,a0,a1,count,soft)=>{
    let d=`M${pt(cx,cy,r0,a0)}`;
    for(let k=0;k<count;k++){const a=a0+(a1-a0)*(k+.5)/count,b=a0+(a1-a0)*(k+1)/count;d+=soft?`Q${pt(cx,cy,r1,a)} ${pt(cx,cy,r0,b)}`:`L${pt(cx,cy,r1,a)} ${pt(cx,cy,r0,b)}`;}
    return d+'Z';
  };

  // Two heads: 'fur' has cheek tufts like the mascot, 'round' is smooth (birds,
  // fish, reptiles, insects). Coordinates are head-local; the head group is moved
  // down 10 units. band/under/helm/rim follow each head's outline.
  const HEAD={
    fur:{d:'M80 44C104 44 124 54 129 73L138 92 129.5 95 134 105C128 117 108 125 80 125 52 125 32 117 26 105L30.5 95 22 92 31 73C36 54 56 44 80 44Z',
      shadow:'M26 105C32 117 52 125 80 125 108 125 128 117 134 105 122 114 102 118 80 118 58 118 38 114 26 105Z',
      lower:'M22 92L30.5 95 26 105C32 117 52 125 80 125 108 125 128 117 134 105L129.5 95 138 92C120 89 100 99 80 99 60 99 40 89 22 92Z',
      band:'M24.5 84C40 68 60 61 80 61 100 61 120 68 135.5 84L127 62C114 51 98 46.5 80 46.5 62 46.5 46 51 33 62Z',
      under:'M24.5 84C40 68 60 61 80 61 100 61 120 68 135.5 84L134 88.5C118 73 100 66 80 66 60 66 42 73 26 88.5Z',
      helm:'M24.5 84C40 68 60 61 80 61 100 61 120 68 135.5 84L131 66C124 46 104 37 80 37 56 37 36 46 29 66Z',
      rim:'M24.5 84C40 68 60 61 80 61 100 61 120 68 135.5 84L132.5 75C118 61 100 54.5 80 54.5 60 54.5 42 61 27.5 75Z',
      gx:26,x:[26,30,28,37]},
    round:{d:'M33 85A47 41 0 1 1 127 85 47 41 0 1 1 33 85Z',
      shadow:'M39.3 105.5A47 41 0 0 0 120.7 105.5Q80 129 39.3 105.5Z',
      lower:'M33.5 90.7A47 41 0 0 0 126.5 90.7C110 88 98 99 80 99 62 99 50 88 33.5 90.7Z',
      band:'M31.5 84C44 69 62 62 80 62 98 62 116 69 128.5 84L121.5 62C110 51 96 47 80 47 64 47 50 51 38.5 62Z',
      under:'M31.5 84C44 69 62 62 80 62 98 62 116 69 128.5 84L127 89C114 75 98 67 80 67 62 67 46 75 33 89Z',
      helm:'M31.5 84C44 69 62 62 80 62 98 62 116 69 128.5 84L125 66C118 46 102 37 80 37 58 37 42 46 35 66Z',
      rim:'M31.5 84C44 69 62 62 80 62 98 62 116 69 128.5 84L126 75C113 62 98 55.5 80 55.5 62 55.5 47 62 34 75Z',
      gx:33,x:[34,36,40,48]},
  };
  const TUFT='M66 51C66 45 68 41 71 38L74.5 44.5C76.5 39 80 35 85 32.5L86.5 42.5C89 40 92 38.5 95.5 38L94 51Z';

  // Ears, horns and other things that sit behind the head. F = head colour,
  // c = the part's own colour. Left side is drawn and mirrored.
  const side=(F,c)=>o('M37 75C28 64 16 62 8 68 13 80 25 86 37 84Z',F)+n('M31 75C25 70 18 69 14 71 18 77 25 80 31 79Z',c);
  const KE={
    none:()=>'',
    pointy:(F,c)=>mir(o('M31 77C26 58 26 40 31 29 33 24.5 38 23.5 42 26 52 32 62 41 69 50Z',F)+n('M36 67C33 55 34 44 37 36 45 40 52 46 58 53Z',c)+sh('M36 67C34.5 57 35 48 37.5 41 41 48 44 55 46 61Z')),
    bigpointy:(F,c)=>mir(o('M31 78C22 54 17 28 21 9 22 4 27 2 31 5 48 18 62 34 70 50Z',F)+n('M35 67C29 50 26 32 28 17 41 28 52 40 59 53Z',c)+sh('M35 67C31 54 29 40 30 28 36 40 42 52 46 61Z')),
    tufted:(F,c)=>mir(o('M35 30L24 8 41 25Z',c)+o('M31 77C26 58 26 40 31 29 33 24.5 38 23.5 42 26 52 32 62 41 69 50Z',F)+n('M36 67C33 55 34 44 37 36 45 40 52 46 58 53Z',CREAM)+sh('M36 67C34.5 57 35 48 37.5 41 41 48 44 55 46 61Z')),
    round:(F,c)=>mir(ci(41,50,15.5,F)+cn(41,50,8.5,c)+sh('M33 53A8.5 8.5 0 0 0 49 53 12 12 0 0 1 33 53Z')),
    small:(F,c)=>mir(ci(42,52,10.5,F)+cn(42,52,5.2,c)),
    big:(F,c)=>mir(ci(31,48,22,F)+cn(31,48,13.5,c)+sh('M19 53A13.5 13.5 0 0 0 44 51 18 18 0 0 1 19 53Z')),
    tall:(F,c)=>mir(el(57,26,11.5,25,F,-10)+en(57.4,28,5.4,17.5,c,-10)),
    long:(F,c)=>mir(el(45,31,9.5,25,F,-25)+en(45.4,32,4.3,16,c,-25)),
    horse:(F,c)=>mir(o('M41 66C36 46 40 28 48 17 58 28 63 40 65 50Z',F)+n('M46 58C43 46 45 36 49 28 54 36 57 44 58 51Z',c)),
    floppy:()=>'',
    side:(F,c)=>mir(side(F,c)),
    horns:(F,c)=>mir(side(F,PINK)+o('M49 53C38 46 34 30 41 13 46 27 55 38 63 46Z',c)+sh('M49 53C42 48 38 38 39 28 44 38 50 46 56 50Z')),
    curlhorns:(F,c)=>mir(side(F,PINK)+o('M63 45C51 27 25 25 19 44 15 58 28 68 38 59 31 61 26 54 30 46 34 38 46 41 52 52Z',c)+ln('M30 34L35 42M44 30L46 39',dk(c),1.6)),
    straighthorns:(F,c)=>mir(side(F,PINK)+o('M51 51L44 3 63 46Z',c)+ln('M48 34L57 31M46 20L53 18',lt(c,.5),1.6)),
    antlers:(F,c)=>mir(side(F,PINK)+ol('M58 48L46 15M51 29L33 20M48 20L53 3',c,5)),
    ossicones:(F,c)=>mir(side(F,PINK)+ol('M62 48L58 24',F,6)+ci(57.6,20,6.5,c)),
    antennae:(F,c)=>mir(ol('M67 48Q61 26 47 19',c,2.6)+ci(46,18,5.2,c)),
    antbent:(F,c)=>mir(ol('M66 48L56 25 41 21',c,2.8)),
    stalks:(F,c)=>mir(ol('M62 48V22',c,5.5)+ci(62,16,9.5,'#fff')+cn(63,17,4.6,INK)+cn(64.6,15.2,1.5,'#fff')),
    crest:(F,c)=>mir(o('M72 50C58 44 51 28 55 14 68 23 75 37 77 50Z',c))+o('M80 51C70 40 70 19 80 6 90 19 90 40 80 51Z',c)+ln('M80 20V44',dk(c),1.5),
    comb:(F,c)=>o('M61 51C56 40 61 29 70 33 70 20 83 17 87 29 96 23 104 35 99 51Z',c)+hl('M70 37C70 30 74 26 79 26 75 30 74 34 74 38Z'),
    plume:(F,c)=>ol('M80 48Q75 27 89 17',c,3)+el(93,13,7.5,5.5,c,-20),
    crown:(F,c)=>ol('M80 48V24M72 48L62 27M88 48L98 27','#2a4f9e',2.2)+ci(80,19,5.2,c)+ci(61,23,5.2,c)+ci(99,23,5.2,c),
    fin:(F,c)=>o('M58 51C65 27 82 11 101 8 95 22 95 36 99 49Z',c)+sh('M80 51C82 34 88 20 101 8 95 22 95 36 99 49Z'),
    spikes:(F,c)=>o('M39 62L41 35 51 47 59 23 68 42 80 16 92 42 101 23 109 47 119 35 121 62Z',c),
    quills:(F,c)=>o(fringe(80,88,50,68,158,382,13,false),c)+ln(fringe(80,88,44,56,170,370,9,false).slice(0,-1),lt(c,.35),1.6),
    mane:(F,c)=>o(fringe(80,86,56,72,0,360,13,true),c)+ln(arc(80,86,56,200,340),dk(c),1.8)+mir(ci(40,47,13,F)+cn(40,47,6.5,dk(F,.3))),
    hood:(F,c)=>o('M80 30C120 30 154 56 152 96 150 126 124 146 80 146 36 146 10 126 8 96 6 56 40 30 80 30Z',c)+mir(n('M18 92C18 66 32 48 50 42 34 60 28 84 30 118 22 110 18 102 18 92Z',lt(c,.45))),
    frill:(F,c)=>o('M12 88C8 44 42 17 80 17 118 17 152 44 148 88Z',c)+ln('M22 76C24 50 48 30 80 30 112 30 136 50 138 76',lt(c,.4),3)+mir(o('M50 52L42 12 63 45Z','#f6eedc')),
    gills:(F,c)=>mir(ol('M35 78L13 65M33 88L8 88M35 98L13 111',c,5)),
    mantle:(F,c)=>o('M38 64L80 0 122 64Z',c)+hl('M52 56L80 10 70 56Z'),
    star:(F,c)=>o(fringe(80,88,44,76,-126,234,5,false),c),
    bell:(F,c)=>o('M14 92C12 40 44 15 80 15 116 15 148 40 146 92 134 84 124 96 112 88 102 98 90 90 80 98 70 90 58 98 48 88 36 96 26 84 14 92Z',c)+hl('M30 60C36 40 52 28 70 25 54 34 44 46 38 64Z'),
    spout:(F,c)=>o('M80 49C75 37 62 35 57 22 66 24 74 28 78 36 76 23 78 11 80 3 82 11 84 23 82 36 86 28 94 24 103 22 98 35 85 37 80 49Z',c),
    horn:(F,c)=>o('M73.5 51L80 0 86.5 51Z',c)+ln('M76 40L84 36M77 29L83 26M78 18L82 16',dk(c,.35),1.6),
    beetlehorn:(F,c)=>ol('M80 50V24M80 26L69 12M80 26L91 12',c,5),
    elephant:(F,c)=>mir(o('M44 60C30 44 9 52 7 78 6 102 18 119 32 113 40 109 45 98 45 88Z',F)+n('M39 68C30 59 17 63 14 80 13 96 22 107 31 104 36 100 39 93 39 86Z',c)),
    owltufts:(F,c)=>mir(o('M33 72L28 28 64 48Z',F)+n('M37 62L35 39 53 50Z',c)),
    koala:(F,c)=>mir(ci(27,60,23,F)+n(fringe(27,60,10,16.5,0,360,9,false),c)),
    frogeyes:(F,c)=>mir(ci(55,51,17,F)+hl('M44 48A12 12 0 0 1 60 38 16 16 0 0 0 44 48Z')),
    bugeyes:(F,c)=>mir(ol('M68 48Q64 34 56 30',dk(c,.4),2.2)+ci(47,56,15,c)+hl('M37 54A11 11 0 0 1 51 44 15 15 0 0 0 37 54Z')),
    sideround:(F,c)=>mir(ci(28,88,14.5,F)+cn(28,88,8,c)),
  };
  // Drawn in front of the head, after the headband.
  const KE_FRONT={
    floppy:(F,c)=>mir(o('M38 58C24 60 15 78 17 97 18 108 26 112 32 105 39 96 42 80 45 62Z',c)+sh('M19 92C24 100 30 96 34 86 34 96 32 104 28 108 22 110 18 104 19 92Z')),
    woolcap:(F,c)=>o('M38 66C28 60 32 46 44 48 44 36 60 32 66 42 72 30 90 30 94 42 100 32 116 36 116 48 128 46 132 60 122 66 110 72 50 72 38 66Z',c)+hl('M48 50C50 44 56 42 62 44 56 46 52 50 50 54Z'),
  };

  // Muzzles. The standard nose sits at (80,97); the mouth hangs below it.
  const NOSE_D='M74.6 94.6Q80 92.4 85.4 94.6 86.2 98 80 100.6 73.8 98 74.6 94.6Z';
  const nose=(c=INK)=>c===INK?n(NOSE_D,INK)+cn(78.2,95.6,1,'#fff',' fill-opacity=".45"'):o(NOSE_D,c,' stroke-width="1.7"');
  const PATCH='M80 91C87 91 90 96 95 99 101 102 103.5 108 102.5 113 100.5 121 90 124.4 80 124.4 70 124.4 59.5 121 57.5 113 56.5 108 59 102 65 99 70 96 73 91 80 91Z';
  const nostrils=(y,dx,c)=>en(80-dx,y,2.5,3.4,c)+en(80+dx,y,2.5,3.4,c);
  const BEAK_IN=n('M73.5 100L80 110 86.5 100Z',MOUTH);
  const KM={
    none:()=>'',
    snout:c=>n(PATCH,c)+nose(),
    rednose:c=>n(PATCH,c)+ci(80,97,6.5,'#ee3b3b')+cn(78,95,1.8,'#fff',' fill-opacity=".7"'),
    teeth:c=>n(PATCH,c)+nose(),
    catnose:c=>en(70.5,108,12.5,10.5,c)+en(89.5,108,12.5,10.5,c)+nose('#f0829a'),
    dot:()=>nose(),
    pinkdot:()=>nose('#f0829a'),
    pignose:c=>el(80,100,10.5,7.6,c)+nostrils(100,4,dk(c,.5)),
    bignose:c=>el(80,110,27,17,c)+nostrils(104,8,dk(c,.6))+hl('M60 104C64 97 72 94.5 80 94.5 72 97 66 101 64 108Z'),
    rhino:c=>el(80,111,28,16.5,c)+nostrils(108,14,dk(c,.6))+o('M71 104C76 92 79 82 80 68 86 82 89 93 91 104 84 108 77 108 71 104Z','#f7ecd6')+sh('M80 68C86 82 89 93 91 104 88 106 85 107 82 107.4 83 94 82 80 80 68Z'),
    hippo:c=>o('M46 110C46 100 56 95 68 96 76 92 84 92 92 96 104 95 114 100 114 110 114 121 104 128 80 128 56 128 46 121 46 110Z',c)+nostrils(102,13,dk(c,.6))+hl('M52 108C53 102 59 99 66 99 60 102 57 106 56 111Z'),
    koalanose:c=>el(80,100,8.5,11.5,c)+hl('M75 96C76 92 78 90.5 81 90.5 78.5 92.5 77.5 95 77.5 98Z'),
    beak:c=>o('M71.5 99L80 113 88.5 99Z',dk(c,.3))+BEAK_IN+o('M67.5 97.5Q80 86 92.5 97.5L80 104.5Z',c)+hl('M72 95Q76 91 80 90.5 76 93 75 96Z'),
    swanbeak:c=>o('M71.5 99L80 113 88.5 99Z',dk(c,.3))+BEAK_IN+o('M67.5 97.5Q80 86 92.5 97.5L80 104.5Z',c)+o('M71 95Q80 86 89 95 80 91.5 71 95Z','#2f2f3a',' stroke-width="1.8"'),
    needle:c=>o('M75.5 95.5Q80 92.5 84.5 95.5L80.6 131Q80 132.4 79.4 131Z',c),
    longbeak:c=>o('M70.5 95.5Q80 89 89.5 95.5L83.5 129Q80 132.5 76.5 129Z',c)+ln('M80 100V126',dk(c,.4),1.4),
    hookbeak:c=>o('M72 101Q80 116 87 102Z',dk(c,.35))+o('M67 96.5Q80 83 93 96.5 93.5 108 81 117 85 108 80 104.5 71 104.5 67 96.5Z',c)+hl('M72 94Q76 89.5 81 89 77 92 76 96Z'),
    bigbeak:c=>o('M64.5 97.5Q80 84 95.5 97.5L80 122Z',c)+n('M70.5 101.5H89.5L86.5 106.5H73.5Z','#ffd23f')+n('M76.6 111.5H83.4L80 117Z','#3b4a7a')+ln('M64.5 97.5Q80 84 95.5 97.5L80 122Z',INK,OW),
    pouch:c=>o('M70 95.5Q80 89 90 95.5L88.5 110Q86.5 128 80 131 73.5 128 71.5 110Z',c)+ln('M73 104Q80 108 87 104',dk(c,.45),1.6),
    duckbill:c=>el(80,105.5,22,10.5,c)+ln('M62 106.5Q80 113.5 98 106.5',dk(c,.5),1.8)+nostrils(100.5,4.5,dk(c,.5))+hl('M64 102C68 98 74 97 80 97 73 99 69 101 67 105Z'),
    bottlenose:c=>el(80,106.5,20.5,11,c)+ln('M63 105Q80 115 97 105',INK,1.9)+hl('M66 103C70 98.5 75 97.5 80 97.5 74 99.5 71 102 69 106Z'),
    toucan:c=>o('M70 106C72 95 84 88 104 89 124 90 137 99 139 109 140 117 133 121 123 119 104 116 84 114 70 106Z',c)+n('M124 93.5C132 97 137.5 102.5 139 109 140 117 133 121 123 119 127 110 127 101 124 93.5Z','#3b3b4d')+ln('M72 104.5C88 105.5 106 107.5 123 108.5',dk(c,.5),1.7)+hl('M80 98C88 93 98 92 108 93 98 94.5 90 97 84 102Z')+ln('M70 106C72 95 84 88 104 89 124 90 137 99 139 109 140 117 133 121 123 119 104 116 84 114 70 106Z',INK,OW),
    flamingo:c=>o('M68 97Q80 87 92 97 96 108 90 119 86 126 81 121 85 113 80 107 72 105 68 97Z',c)+n('M91.6 113C90.8 116 89.6 118 88.5 120.5 85.5 125.5 81 121 81 121 83.5 117 84 114 82.5 110.5Z','#3b3346')+ln('M68 97Q80 87 92 97 96 108 90 119 86 126 81 121 85 113 80 107 72 105 68 97Z',INK,OW),
    trunk:c=>mir(o('M67 106C63 113 62 120 66 127 70 122 72 116 73 109Z','#fff6e6',' stroke-width="2"'))+ol('M80 97C80 106 79 114 84 120 90 127 101 125 102 115',c,13)+ln('M75 103H85M75.5 109H86',dk(c,.3),1.5),
    trunkish:c=>ol('M80 96V107',c,14)+nostrils(110.5,3.2,dk(c,.6)),
    longsnout:c=>o('M70 95.5Q80 90.5 90 95.5L86.5 124Q80 131.5 73.5 124Z',c)+en(80,125,4.6,3,INK)+hl('M74 98Q77 95.5 80 95.5L78 112Z'),
    reptile:c=>el(80,108,30,15,lt(c,.22))+nostrils(100.5,7,dk(c,.6)),
    croc:c=>o('M38 106C50 94 68 96 80 99 92 96 110 94 122 106L117 121C104 131 56 131 43 121Z',c)+n('M48 113.5L52 121 56 115.5 60 123 64 117 68 124 72 118 76 124.5 80 118.5 84 124.5 88 118 92 124 96 117 100 123 104 115.5 108 121 112 113.5Q80 123 48 113.5Z','#fffaf0')+ln('M44 112Q80 123 116 112',INK,1.9)+nostrils(102,8,dk(c,.6)),
    tusks:c=>mir(o('M71 110C69 120 70 130 74 136 77 128 78 120 78 111Z','#fff6e6',' stroke-width="2"'))+el(70,106.5,12.5,9.5,c)+el(90,106.5,12.5,9.5,c)+nose(),
    sword:c=>o('M74.5 96Q80 93 85.5 96L80.8 141Q80 143 79.2 141Z',c),
  };
  // Drawn over the mouth.
  const KM_FRONT={
    teeth:()=>o('M75.3 104.6H84.7V112Q80 114 75.3 112Z','#fff',' stroke-width="1.7"')+ln('M80 104.6V112.6',INK,1.2),
    hippo:()=>o('M60 121H67.5V129.5H60ZM92.5 121H100V129.5H92.5Z','#fffaf0',' stroke-width="1.8"'),
  };
  // Where the mouth goes for each muzzle: [mode, dx, dy, scale].
  const MOUTH_AT={bignose:['grin',0,9.5,.82],rhino:['grin',0,10.5,.78],pignose:['grin',0,5,.92],koalanose:['grin',0,9.5,.78],hippo:['wide',0,8.5,.8],reptile:['wide',0,3,.92],croc:['none'],duckbill:['none'],bottlenose:['none'],trunk:['grin',-11,10,.72],trunkish:['grin',0,13.5,.72],tusks:['grin',0,8,.8],longsnout:['none'],sword:['none'],
    beak:['beak'],swanbeak:['beak'],needle:['beak'],longbeak:['beak'],hookbeak:['beak'],bigbeak:['beak'],pouch:['beak'],toucan:['beak'],flamingo:['beak']};
  function kpMouths(mode,dx=0,dy=0,s=1) {
    let neutral='',happy='',sad='';
    if(mode==='grin'){
      const lips=ln('M80 100.4V103.4M70.6 101.6Q70.8 105.4 75 105.3 78.6 105.1 80 103.4 81.4 105.1 85 105.3 89.2 105.4 89.4 101.6',INK,1.9);
      neutral=o('M73 104.9Q76.6 106.3 80 103.4 83.4 106.3 87 104.9 87.6 116.6 80 116.6 72.4 116.6 73 104.9Z',MOUTH,' stroke-width="1.9"')+n('M76.2 112.8Q78 110.2 80 111.8 82 110.2 83.8 112.8 83.2 115.4 80 115.4 76.8 115.4 76.2 112.8Z',TONGUE)+lips;
      happy=o('M71.4 104.8Q76 106.6 80 103.4 84 106.6 88.6 104.8 89.8 120.4 80 120.4 70.2 120.4 71.4 104.8Z',MOUTH,' stroke-width="1.9"')+n('M75 115.4Q77.6 112 80 114 82.4 112 85 115.4 84 119.2 80 119.2 76 119.2 75 115.4Z',TONGUE)+lips;
      sad=ln('M80 100.4V104M73 110Q80 103.6 87 110',INK,2.2);
    } else if(mode==='wide'){
      neutral=o('M63 106.5Q80 111.5 97 106.5 95 119.5 80 119.5 65 119.5 63 106.5Z',MOUTH,' stroke-width="1.9"')+n('M72.5 115Q76.5 111 80 113.4 83.5 111 87.5 115 85.5 118.4 80 118.4 74.5 118.4 72.5 115Z',TONGUE);
      happy=o('M60 105.5Q80 111.5 100 105.5 98 123.5 80 123.5 62 123.5 60 105.5Z',MOUTH,' stroke-width="1.9"')+n('M70.5 118Q75.5 113 80 115.8 84.5 113 89.5 118 87 122.4 80 122.4 73 122.4 70.5 118Z',TONGUE);
      sad=ln('M66 113Q80 104 94 113',INK,2.2);
    }
    if(mode==='grin')s*=1.14;
    const t=dx||dy||s!==1?` transform="translate(${+(80+dx-80*s).toFixed(2)} ${+(104+dy-104*s).toFixed(2)}) scale(${s})"`:'';
    return `<g${t}><g class="character-mouth-neutral">${neutral}</g><g class="character-mouth-happy">${happy}</g><g class="character-mouth-sad">${sad}</g></g>`;
  }

  // Face markings. They are drawn over the head fill and the head outline is
  // stroked again on top, so shapes may run right up to the edge. h = head.
  const KK={
    none:()=>'',
    cheeks:(c)=>mir(n('M52.5 92C44 91 36.5 98.5 37 109 37.3 114 40 116.6 43.4 115.4 42.4 106 46 98.4 54 95.6 55.4 94 54.6 92.2 52.5 92Z',c)+en(66,73.6,6.6,3.3,c,24)),
    stripes:(c,h)=>mir(n(`M${h.x[0]} 91L${h.x[0]+13} 93.6 ${h.x[0]+1} 96ZM${h.x[1]} 100L${h.x[1]+12} 101.6 ${h.x[1]+1} 105ZM${h.x[2]+3} 109L${h.x[2]+14} 108.6 ${h.x[2]+6} 113.4Z`,c))+n('M76.5 62L80 76 83.5 62ZM66 64L71.5 75 72 63ZM94 64L88.5 75 88 63Z',c),
    spots:(c)=>cn(42,95,3.2,c)+cn(49,106,2.5,c)+cn(118,96,2.7,c)+cn(111,107,3.2,c)+cn(80,70,2.6,c)+cn(71,65.5,1.9,c),
    rosettes:(c)=>[[42,95,3.4],[49.5,106.5,2.8],[118,96,3],[110.5,107,3.4],[80,71,2.8]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="2"/>`).join(''),
    patches:(c)=>en(61.5,90.5,11,13,c,-22)+en(98.5,90.5,11,13,c,22),
    bandit:(c,h)=>n(`M${h.gx+5} 87C48 76 68 80 80 87 92 80 112 76 ${155-h.gx} 87L${154-h.gx} 98C112 102 96 101 80 95.5 64 101 48 102 ${h.gx+6} 98Z`,c),
    blaze:(c)=>n('M74.5 60C76.5 72 76 84 72.5 93.5H87.5C84 84 83.5 72 85.5 60Z',c),
    lowerface:(c,h)=>n(h.lower,c),
    cap:(c)=>n('M38 76C52 66 68 61 80 61 92 61 108 66 122 76 108 73 92 76 80 87 68 76 52 73 38 76Z',c),
    facemask:(c)=>n('M80 75C72 75 67 80 60 80 46 80 38 92 38.5 104 40 116 58 123.6 80 123.6 102 123.6 120 116 121.5 104 122 92 114 80 100 80 93 80 88 75 80 75Z',c),
    foxmask:(c,h)=>n(`M${h.x[1]-1} 100C46 93 66 97 80 91 94 97 114 93 ${161-h.x[1]} 100 126 116 108 124.6 80 124.6 52 124.6 34 116 ${h.x[1]-1} 100Z`,c),
    penguinface:(c)=>n('M80 77C74 68 57 66 47.5 77 40 87 42 106 54 116 64 123.5 96 123.5 106 116 118 106 120 87 112.5 77 103 66 86 68 80 77Z',c),
    discs:(c)=>`<g stroke-width="1.8" stroke="${dk(c,.4)}">${ci(62,90,17,c)+ci(98,90,17,c)}</g>`,
    cowpatch:(c)=>n('M46 80C52 72 66 72 73 80 77 88 74 99 65 102 54 105 44 96 46 80ZM103 104C108 100 117 102 119 108 119 114 111 118 104 115 100 112 100 107 103 104Z',c),
    tearline:(c)=>ln('M69.5 97.5Q67 107 60.5 114M90.5 97.5Q93 107 99.5 114',c,3),
    face:(c)=>n('M80 70.5C70 64 52 66 44.5 80 38.5 94 46 114 80 123 114 114 121.5 94 115.5 80 108 66 90 64 80 70.5Z',c),
    fringe:(c)=>o('M61 61L65 76 71.5 67 77.5 80 84 67 90 76 97 61Z',c),
    wattle:(c)=>o('M80 109C86 109 88.5 117 85 123.5 81.5 128 76.5 124 76 118 76 113 77 109 80 109Z',c),
    bands:(c)=>mir(n('M43 73C37 88 39 106 48 119L57 122.4C48 109 46 90 51 71Z',c)),
    eyespot:(c,h)=>mir(en(49,80,9.5,5.2,c,-24))+n(h.shadow,c),
    cheekstripes:(c)=>ln('M64.5 96V112M58.5 98V110M95.5 96V112M101.5 98V110',c,3.2),
    scales:(c)=>mir(ln('M34 98Q38.5 93 43 98 47.5 93 52 98M38.5 106Q43 101 47.5 106 52 101 56.5 106M45 114Q49.5 109 54 114',c,1.9)),
    collar:()=>'',
  };

  // Tails and other things behind the body (body coordinates). Entries marked in
  // KT_SIDE stick out on the right, and the whole figure moves left to make room.
  const TAIL_ARC=arc(125,130,21.5,116,-114), LONG='M116 174C146 178 162 156 158 128 156 114 150 104 152 91';
  const KT={
    none:()=>'',
    bushy:(c)=>ln(TAIL_ARC,INK,43+OW*2)+ln(TAIL_ARC,c,43)+ln(arc(125,130,11,100,-80),SHADE,20,' stroke-opacity=".2" stroke-linecap="butt"')+ln(arc(125,130,21.5,-114,-74),CREAM,43,' stroke-linecap="butt"')+ln(arc(125,130,37,36,-16),'#fff',3,' stroke-opacity=".3"')+ln(arc(125,130,43,116,-114),INK,OW),
    striped:(c,F)=>ln(TAIL_ARC,INK,43+OW*2)+ln(TAIL_ARC,F,43)+ln(arc(125,130,21.5,96,-66),c,43,' stroke-dasharray="7.5 9.4" stroke-linecap="butt"')+ln(arc(125,130,21.5,-114,-76),CREAM,43,' stroke-linecap="butt"')+ln(arc(125,130,43,116,-114),INK,OW),
    long:(c)=>ol(LONG,c,10.5)+ln('M131 172.5C150 168 158 150 155 130',SHADE,3.4,' stroke-opacity=".22"'),
    ringed:(c,F)=>ol(LONG,F,11.5)+ln(LONG,c,11.5,' stroke-dasharray="5 9" stroke-dashoffset="-22" stroke-linecap="butt"'),
    thin:(c)=>ol(LONG,c,4.2),
    tuft:(c,F)=>ol(LONG,F,4.2)+o('M152 96C145 90 145 79 152 72 159 79 159 90 152 96Z',c),
    puff:(c)=>ci(139,151,14.5,c)+hl('M130 147A10 10 0 0 1 143 140 14 14 0 0 0 130 147Z'),
    curly:(c)=>ol('M116 176C146 180 162 160 158 138 155 122 138 118 133 130 130 140 140 147 146 139',c,7.5),
    fish:(c)=>o('M118 176C133 170 140 154 136 131L150 141 165 121C169 145 160 170 138 182Z',c)+ln('M142 146L150 166M152 138L157 160',dk(c,.3),1.6),
    fan:(c)=>el(133,146,8,22,c,14)+el(141,152,8,22,c,36)+el(147,161,8,21,c,60),
    forked:(c)=>o('M118 174L161 118 152 151 168 153 128 184Z',c),
    paddle:(c)=>el(146,142,13.5,27,c,16)+ln('M141 126L153 132M139 138L153 145M139 151L151 158',lt(c,.35),1.5),
    spiky:(c)=>o('M134 182L146 187 146 176 157 177 154 166 165 163 159 153 168 146 161 138 167 128 158 124',dk(c,.3))+o('M116 180C146 182 164 160 160 128 158 116 154 106 150 97 148 112 146 128 138 140 132 150 124 154 116 156Z',c),
    stinger:(c)=>ol(arc(136,136,26,104,-96),c,11)+ln(arc(136,136,26,90,-80),INK,11,' stroke-dasharray="1.6 11" stroke-linecap="butt"')+o('M137 114L121 105 134 100Z','#3a3346'),
    segments:(c)=>ci(153,121,9.5,c)+ci(149,145,12.5,c)+ci(137,168,16,c),
    glow:(c)=>cn(143,150,22,c,' fill-opacity=".3"')+ci(143,150,13,c)+hl('M135 146A9 9 0 0 1 147 140 13 13 0 0 0 135 146Z'),
    snailshell:(c)=>ci(132,134,35,c)+ln('M132 134m-20 4a21 21 0 1 1 22 17 13 13 0 1 1-10-17 6 6 0 1 1 7 6',dk(c,.35),2.6)+hl('M106 122A30 30 0 0 1 136 104 34 34 0 0 0 106 122Z'),
    shell:(c)=>o('M9 187C7 140 40 110 80 110 120 110 153 140 151 187Z',c)+mir(ln('M15 172C18 150 26 136 38 126',lt(c,.4),2.2)),
    wings:(c)=>mir(o('M36 132C20 108 4 114 7 142 10 162 26 170 40 158Z',c)+ln('M32 140C24 133 16 131 11 135M34 150C26 148 18 150 14 155',dk(c,.3),1.4)),
    bwings:(c)=>mir(o('M38 150C24 148 10 156 12 172 14 186 32 188 42 176Z','#9ed2f5')+o('M38 128C26 92 4 90 7 122 9 142 22 153 40 148Z',c)+cn(20,120,6,'#fff6e6',' fill-opacity=".8"')),
    dwings:(c)=>mir(o('M40 128C28 112 14 104 6 109 8 122 22 134 40 138Z',c)+o('M40 142C26 138 10 142 6 151 13 160 28 158 42 152Z',c)+ln('M34 130L14 115M34 146L14 151',dk(c,.3),1.3)),
    legs:(c)=>mir(ol('M34 142L17 128 8 139M32 154L14 150 7 163M34 166L17 172 11 185',c,4.5)),
    tentacles:(c)=>mir(ol('M36 150C24 152 14 143 17 131M32 170C20 176 9 168 9 155',c,8.5)),
    bigfan:(c)=>o(fringe(80,128,58,74,170,370,7,true),c)+ln(fringe(80,128,46,58,180,360,7,true).slice(0,-1),lt(c,.35),2.2),
    peafan:(c)=>o(fringe(80,128,58,74,170,370,7,true),c)+[194,220,246,270,294,320,346].map(a=>{const p=pt(80,128,57,a).split(' ');return ci(p[0],p[1],5.5,'#ffc81f')+cn(p[0],p[1],2.6,'#2a4f9e');}).join(''),
  };
  const KT_SIDE=new Set(['bushy','striped','long','ringed','thin','tuft','puff','curly','fish','fan','forked','paddle','spiky','stinger','segments','glow','snailshell']);

  // Classic species 1-50 described with the same parts as EXTRA:
  // ears, ear colour, muzzle, muzzle colour, marking, marking colour, tail, tail colour, flags.
  const KP_BASE={
    bear:['round','#f0bfa6','snout',CREAM,'none','','puff','',''],
    rabbit:['tall','#f5b3c0','catnose',CREAM,'none','','puff','#fff6e6',''],
    cat:['pointy','#f6c1b8','catnose',CREAM,'stripes','#c8873f','long','',''],
    fox:['pointy',CREAM,'dot','','foxmask',CREAM,'bushy','',''],
    penguin:['none','','beak','#f6a821','penguinface','#fffaf0','none','','bs'],
    sheep:['side','#e9b9a6','snout',CREAM,'face','#d9b996','puff','',''],
    elephant:['elephant','#eab6cf','trunk','','none','','none','','s'],
    zebra:['horse','#f2b8c4','bignose','#5e5c70','stripes','#3d3d52','tuft','#3d3d52',''],
    giraffe:['ossicones','#a36d44','bignose','#ffe5ad','spots','#b97a45','tuft','#a36d44',''],
    lion:['mane','#b5622f','snout','#fff0c7','none','','tuft','#a8552d',''],
    rhino:['small','#e9b9c6','rhino','#9fb3ad','none','','none','','s'],
    owl:['owltufts','#7a5338','beak','#f0a93a','discs','#fbecd4','fan','#8a6347','bs'],
    squirrel:['pointy','#f7cba8','snout',CREAM,'none','','bushy','',''],
    hedgehog:['quills','#7a5238','snout','#f8e9d6','face','#f4dcbc','none','',''],
    raccoon:['pointy','#e9e6ee','snout',CREAM,'bandit','#45434f','striped','#45434f',''],
    wolf:['pointy','#dfe5ee','dot','','foxmask','#f0f3f7','bushy','',''],
    horse:['horse','#f2b8c4','bignose','#dfae84','fringe','#5a3520','tuft','#5a3520',''],
    cow:['horns','#efe0b8','bignose','#f5b3bf','cowpatch','#463c45','tuft','#463c45',''],
    llama:['long',PINK,'snout','#fffaf0','fringe','#fffaf0','puff','',''],
    goat:['horns','#b3a184','snout','#f8f2e6','none','','puff','',''],
    camel:['small','#b9874f','bignose','#f1d19c','fringe','#b47d42','tuft','#b47d42',''],
    kangaroo:['long','#f3c4aa','snout',CREAM,'none','','long','',''],
    mouse:['big','#f4bfd0','catnose','#f7f2f9','none','','thin','#ee8fae',''],
    seal:['none','','catnose','#e4ecf4','none','','none','','fs'],
    otter:['small','#5d3e30','snout','#f0dcc2','lowerface','#ecd5b8','long','',''],
    hippo:['small','#eab9d0','hippo','#dcb9dc','none','','none','','s'],
    crocodile:['none','','croc','#b4dc92','none','','spiky','','s'],
    tiger:['round','#f7c08a','catnose','#fff0ce','stripes','#5b3d38','ringed','#5b3d38',''],
    panda:['round','#3f3c52','dot','','patches','#5f5b76','none','',''],
    koala:['koala','#f3e6f0','koalanose','#544f66','none','','none','',''],
    frog:['frogeyes','','none','','lowerface','#e6f2b0','none','','s'],
    turtle:['none','','none','','lowerface','#d0e39a','shell','#7d9a54','s'],
    monkey:['sideround','#f0c49c','none','','face','#f3cda6','curly','',''],
    deer:['antlers','#8f6245','snout','#fff1d9','spots','#fff1d9','puff','#fff6e6',''],
    parrot:['crest','#f0825c','hookbeak','#f0bb55','patches','#fff6dc','fan','#f0825c','bs'],
    toucan:['none','','toucan','#f5a53c','face','#fdf3d3','fan','#3d4a66','bs'],
    flamingo:['crest','#e9769a','flamingo','#fbd3d8','none','','fan','#e9769a','bs'],
    chicken:['comb','#e5403a','beak','#f5a630','wattle','#e5403a','fan','#f0e2c4','bs'],
    duck:['plume','#e9b93a','duckbill','#f59a35','none','','fan','#e9c64a','bs'],
    eagle:['none','','hookbeak','#f5b92c','none','','fan','#fbfbf6','bs'],
    peacock:['crown','#2fb39c','beak','#e8aa38','none','','peafan','#2a9d8a','bs'],
    swan:['none','','swanbeak','#f48a35','none','','fan','#f2f4fb','bs'],
    bee:['antennae','#3a2f2a','none','','none','','wings','#e3f3ff','s'],
    ladybug:['antennae','#2a2730','none','','spots','#2a2730','none','','s'],
    butterfly:['antennae','#5a4578','none','','none','','bwings','#f6a6c9','s'],
    ant:['antbent','#3b2a22','none','','none','','legs','#3b2a22','s'],
    dragonfly:['bugeyes','#2f8fae','none','','none','','dwings','#dff6ff','s'],
    beetle:['beetlehorn','#2f5a43','none','','none','','legs','#2f5a43','s'],
    snail:['stalks','#d9c08e','none','','none','','snailshell','#e08f52','s'],
    hamster:['small','#f3bfa6','catnose','#fdeedd','cheeks','#fdeedd','none','',''],
  };
  // Per-species adjustments for this style only: ear (replaces the EXTRA part),
  // earF (ear colour when not the head colour), head (head colour when not the
  // coat), paw, limb ('paw','wing','fin','bug','none'), body ('wool','stripes',
  // 'spots','ruff'), bodyC, mouth, front (part in front of the head).
  const KP_OPT={
    redpanda:{earF:CREAM,earC:'#8a2c2c',paw:'#6c253d',tailC:'#a3312a'},
    panda:{earF:'#3f3c52',paw:'#3f3c52'},
    sheep:{front:'woolcap',body:'wool',paw:'#bf9a78'},
    eagle:{head:'#fbfbf6'},
    frog:{mouth:'wide'},turtle:{mouth:'wide'},
    bee:{body:'stripes',bodyC:'#3a2f2a',limb:'bug'},ladybug:{body:'spots',bodyC:'#2a2730',limb:'bug'},butterfly:{limb:'bug'},ant:{limb:'bug'},dragonfly:{limb:'bug'},beetle:{limb:'bug'},
    snail:{limb:'none'},goat:{beard:'#e9dfcc'},zebra:{body:'stripes',bodyC:'#3d3d52'},tiger:{body:'stripes',bodyC:'#5b3d38'},giraffe:{body:'spots',bodyC:'#b97a45'},cow:{body:'spots',bodyC:'#463c45'},
    penguin:{body:'belly',bodyC:'#fffaf0'},toucan:{body:'belly',bodyC:'#fdf3d3'},owl:{body:'belly',bodyC:'#fbecd4'},
    porcupine:{ear:'quills'},vulture:{body:'ruff',bodyC:'#f3ead8'},condor:{body:'ruff',bodyC:'#ffffff'},tasdevil:{body:'ruff',bodyC:'#ffffff'},
    dalmatian:{body:'spots',bodyC:'#2b2b33'},leopard:{body:'spots',bodyC:'#5a3a1e'},cheetah:{body:'spots',bodyC:'#3a2a1e'},jaguar:{body:'spots',bodyC:'#4a2e18'},snowleopard:{body:'spots',bodyC:'#6b6a7a'},
    wasp:{body:'stripes',bodyC:'#2e2e3a',limb:'bug'},clownfish:{body:'stripes',bodyC:'#ffffff'},okapi:{body:'stripes',bodyC:'#f3ead8'},
    snake:{limb:'none'},cobra:{limb:'none'},worm:{limb:'none'},caterpillar:{limb:'none'},jellyfish:{limb:'none'},seahorse:{limb:'fin'},stingray:{limb:'fin'},
    octopus:{limb:'none'},squid:{limb:'none'},starfish:{limb:'none'},
    spider:{limb:'bug'},scorpion:{limb:'bug'},grasshopper:{limb:'bug'},cricket:{limb:'bug'},firefly:{limb:'bug'},mantis:{limb:'bug'},centipede:{limb:'bug'},crab:{limb:'bug'},
    treefrog:{mouth:'wide',ear:'frogeyes'},toad:{mouth:'wide',ear:'frogeyes'},axolotl:{mouth:'wide'},salamander:{mouth:'wide'},gecko:{mouth:'wide'},
    shark:{mouth:'wide'},whale:{mouth:'wide'},orca:{mouth:'wide'},
    moth:{tail:'bwings',limb:'bug'},bat:{limb:'wing'},
  };
  const specCache=new Map();
  function kpSpec(kind) {
    if(specCache.has(kind))return specCache.get(kind);
    const row=KP_BASE[kind]||EXTRA_BY_KEY.get(kind).slice(4);
    const [ear,earC,muz,muzC,mark,markC,tail,tailC,flags]=row;
    const spec={ear,earC,muz,muzC,mark,markC,tail,tailC,flags,...KP_OPT[kind]};
    specCache.set(kind,spec);return spec;
  }

  const scaleD=(d,k,cx,cy)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(m,x,y)=>`${+(cx+(x-cx)*k).toFixed(1)} ${+(cy+(y-cy)*k).toFixed(1)}`);
  const PAW=scaleD('M35 175C35 163 42 156.5 50.5 156.5 59 156.5 66 163 66 175 66 181 64 187 59.5 187 57 187 55.5 185.5 55 184 54 186.5 52.5 188 50.5 188 48.5 188 47 186.5 46 184 45.5 185.5 44 187 41.5 187 37 187 35 181 35 175Z',1.16,50.5,188);
  const LIMB={
    paw:c=>o(PAW,c)+ln('M45.3 183.5V175M55.7 183.5V175',INK,1.9)+hl('M38.5 168C39.5 161 44 157 50 157 45.5 160 43 164 42.5 169Z'),
    bug:c=>o('M38 177C38 167 43 161 50.5 161 58 161 63 167 63 177 63 184 58 188 50.5 188 43 188 38 184 38 177Z',c)+hl('M42 173C43 168 46 165.5 50 165.5 47 167.5 45.5 170.5 45.5 174Z'),
    wing:c=>o('M33 181C31 167 38 156.5 50 155 62 157 69 167 66 180L60.5 174.5 57.5 186 51.5 177 47 188 42 177.5Z',c)+hl('M39 170C40 164 44 160.5 49 160 45.5 163 43.5 166.5 43 171Z'),
    fin:c=>o('M35 186C30 171 39 157 54 156 65 160 69 173 63 187 55 180 44 180 35 186Z',c)+ln('M46 166L44 178M54 165L54 177',dk(c,.3),1.5),
    none:()=>'',
  };
  const BODY='M40 126C28 140 24 164 24 187.5H136C136 164 132 140 120 126Z';

  function kpCostume(variant,h) {
    const steel='#c9d6e6', gold='#e6b44c', blue='#3f72b8', white='#fbfdff';
    const tunic=o('M24 187.5C24 164 28 142 40 128L80 160 120 128C132 142 136 164 136 187.5Z',white)+ln('M41 131.5L80 162 119 131.5',blue,3.6);
    if(variant===0)return {
      tunic:`<g class="costume-tunic">${tunic}${ln('M72 166V187M88 166V187','#a9c8ee',4)}${ci(80,165,4.6,gold)}</g>`,
      head:`<g class="costume-helmet">${o('M71.5 40C65 24 68 6 80 1 92 6 95 24 88.5 40Z',blue)+ln('M76 12V36M84 12V36','#a9c8ee',1.8)+o(h.helm,steel)+hl('M44 62C50 50 62 43.5 76 42.5 62 47 54 54 50 66Z')+o(h.rim,gold)+o('M76.6 60.6H83.4V72L80 75.6 76.6 72Z',gold)+mir(o(`M${h.gx-1.5} 84L${h.gx-.5} 100C${h.gx+2} 105 ${h.gx+8} 103 ${h.gx+10} 98L${h.gx+12} 77Z`,steel))}</g>`,
      shield:`<g class="costume-shield">${ci(128,158,23,gold)+ci(128,158,16.5,'#dbe6f0')+ci(128,158,9.5,blue)}${ln('M123.5 162L128 153 132.5 162','#fff2cf',2.2)+hl('M112 152A17 17 0 0 1 126 141.5 21 21 0 0 0 112 152Z')}</g>`
    };
    return {
      tunic:`<g class="costume-tunic">${tunic}${ln('M80 164V187',blue,3)}${ln('M73 172H87M73 180H87',blue,2)}</g>`,
      head:`<g class="costume-headband">${o(`M${160-h.gx-3} 68C${160-h.gx+8} 64 ${160-h.gx+15} 68 ${160-h.gx+19} 78L${160-h.gx+11} 78 ${160-h.gx+10} 93C${160-h.gx+4} 88 ${160-h.gx} 80 ${160-h.gx-3} 74Z`,white)+o(h.band,white)}<path d="${h.band}" fill="none" stroke="${blue}" stroke-width="3.4" transform="translate(80 72) scale(.93 .62) translate(-80 -70.5)"/>${ln(`M${160-h.gx+3} 72L${160-h.gx+11} 82`,blue,2.6)}</g>`,
      shield:`<g class="costume-shield">${o('M107 138C120 132.5 140 132.5 153 138V159C153 175 143 183 130 189 117 183 107 175 107 159Z',white)+ln('M112.5 142.5C122 139 138 139 147.5 142.5V159C147.5 171 140 178 130 183 120 178 112.5 171 112.5 159Z',blue,2)+ln('M130 150V173M121 151C121 164 139 164 139 151M125.5 151C125.5 159.5 134.5 159.5 134.5 151M124.5 173.5H135.5',blue,2.1)}</g>`
    };
  }

  const kpCache=new Map();
  function kavpopArt(avatar) {
    const key=avatar+THEME;
    if(kpCache.has(key))return kpCache.get(key);
    const kind=species[avatar % SPECIES], S=kpSpec(kind), fur=vivid(coatFor(avatar)), V=c=>c?vivid(c):c;
    const dressed=THEME==='hanukkah', variant=team(avatar);
    const smooth=S.flags.includes('s'), bird=S.flags.includes('b'), fins=S.flags.includes('f');
    const h=smooth?HEAD.round:HEAD.fur, headC=S.head||fur;
    const earKind=S.ear in KE?S.ear:'none', plainEar=['round','small','big','pointy','bigpointy','long','tall'].includes(earKind);
    const earC=!S.earC||(plainEar&&V(S.earC)===(S.earF||headC))?PINK:V(S.earC);
    const ears=KE[earKind](S.earF||headC,earC);
    const front=(KE_FRONT[S.front||S.ear]||(()=>''))(headC,S.front?fur:V(S.earC)||dk(fur));
    const markKind=S.mark in KK?S.mark:'none', markC=V(S.markC)||CREAM;
    const mark=KK[markKind](markC,h);
    const muzKind=S.muz in KM?S.muz:'none', muzC=V(S.muzC)||headC;
    const muzzle=KM[muzKind](muzC), muzzleFront=(KM_FRONT[muzKind]||(()=>''))();
    const mouth=kpMouths(...(S.mouth&&(muzKind==='none'||muzKind==='dot')?[S.mouth]:MOUTH_AT[muzKind]||['grin']));
    // Dark faces get a light rim around the eyes and light brows.
    const eyeBg=['patches','bandit','face','facemask','penguinface','discs'].includes(markKind)?markC:headC, dark=lum(eyeBg)<.3;
    const eyes=`<g class="character-eyes">${[63,97].map(x=>`<ellipse cx="${x}" cy="90" rx="6.2" ry="7.8" fill="${INK}" ${dark?`stroke="${lt(eyeBg,.5)}" stroke-width="1.2"`:'stroke="none"'}/>${cn(x+1.7,86.7,2.4,'#fff')+cn(x-2,93.5,1.1,'#fff')}`).join('')}</g>`;
    const brows=ln('M54.5 84.6Q59 78.6 65.5 80.3L72 84.7M105.5 84.6Q101 78.6 94.5 80.3L88 84.7',dark?lt(eyeBg,.5):INK,3);
    const fluffy=!smooth, tuftC=markKind==='fringe'?markC:headC;
    const costume=dressed?kpCostume(variant,h):{tunic:'',head:'',shield:''};
    const band=BANDS[avatar % BANDS.length];
    const wear=dressed?costume.head:o(h.band,band)+ln('M45 61.5C56 55 68 51.5 80 51.5 90 51.5 100 53.5 109 57',lt(band,.55),2.4)+sh(`M80 61C100 61 120 68 ${h===HEAD.fur?135.5:128.5} 84L${h===HEAD.fur?133:126} 77C118 65.5 100 58 80 57.4Z`);
    const tuft=fluffy&&!(dressed&&variant===0)?o(TUFT,tuftC):'';
    const head=`${ears}${o(h.d,headC)}${mark}${sh(h.shadow)}${dressed&&variant===0?'':sh(h.under)}${ln(h.d,INK,OW)}${S.beard?o('M71 121Q80 146 89 121Z',S.beard):''}${muzzle}${mouth}${muzzleFront}${brows}${eyes}${tuft}${wear}${front}`;

    const tailKind=S.tail in KT?S.tail:'none', tailC=V(S.tailC)||fur;
    const tail=KT[tailKind](tailC,fur);
    const pawC=S.paw||(lum(fur)<.3?lt(fur,.3):dk(fur,.42));
    const limbKind=S.limb||(fins?'fin':bird?'wing':'paw'), limb=LIMB[limbKind](limbKind==='paw'||limbKind==='bug'?pawC:dk(fur,.28));
    let chest='';
    const bc=S.bodyC?V(S.bodyC):CREAM;
    if(S.body==='stripes')chest=n('M28 170L44 166 29 160ZM132 170L116 166 131 160ZM33 146L48 146 36 139ZM127 146L112 146 124 139Z',bc)+n('M70 150L80 164 90 150 80 155Z',bc);
    else if(S.body==='spots')chest=cn(42,148,4.2,bc)+cn(116,146,3.4,bc)+cn(74,160,3.2,bc)+cn(92,172,4,bc)+cn(64,178,2.6,bc)+cn(122,172,2.8,bc);
    else if(S.body==='belly')chest=n('M52 187C52 160 62 140 80 140 98 140 108 160 108 187Z',bc);
    const bodyD=S.body==='wool'?'M27 187.5C22 176 24 164 31 158 26 146 32 134 42 130 44 120 58 116 66 122H94C102 116 116 120 118 130 128 134 134 146 129 158 136 164 138 176 133 187.5Z':BODY;
    const ruff=S.body==='ruff'?o(fringe(80,132,40,54,8,172,7,true),bc):'';
    const body=`${o(bodyD,fur)}${chest}${costume.tunic}${ruff}${sh('M30 147C50 158 110 158 130 147V126H30Z')}${ln(bodyD,INK,OW)}`;
    const dx=KT_SIDE.has(tailKind)?-13:0;
    const art=`<g transform="translate(${+(-6.4+dx*1.08).toFixed(2)} -15.04) scale(1.08)" stroke="${INK}" stroke-width="${OW}" stroke-linejoin="round" stroke-linecap="round"><g class="character-body">${KT_SIDE.has(tailKind)?`<g class="character-tail">${tail}</g>`:`<g class="character-tail"></g>${tail}`}${body}<g class="character-arm character-arm-left">${limb}</g><g class="character-arm character-arm-right">${costume.shield}<g transform="matrix(-1 0 0 1 160 0)">${limb}</g></g><g transform="translate(0 18)"><g class="character-head">${head}</g></g></g></g>`;
    kpCache.set(key,art);return art;
  }
  const KP_SPARKS=`<g class="character-excitement" fill="none" stroke-linecap="round" stroke-width="5"><path d="M20 40 8 31M33 27 27 13M127 27l6-14" stroke="#2fe0c8"/><path d="M12 56-2 54M140 40l12-9" stroke="#ff5c8a"/></g>`;

  function html(avatarInteger,reaction='idle',streak=0) {
    if(!validId(avatarInteger))return pendingHTML();
    const avatar=avatarInteger;const variant=team(avatar),dressed=THEME==='hanukkah';
    const mood = knownReactions.has(reaction) ? reaction : 'idle';
    const count=candleCount(streak),hot=count>0;
    const kind = species[avatar % SPECIES];
    const fur = coatFor(avatar);
    const costumeName=dressed?(variant===0?'greek':'chashmonai'):'none';
    if(STYLE==='kavpop')return `<span class="party-character style-kavpop costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true" style="--kp-delay:-${(avatar*0.37%2).toFixed(2)}s"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true">${kavpopArt(avatar)}${KP_SPARKS}${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${THEME==='animals'?flameArt(Math.min(99,Math.trunc(streak))):menorahArt(count)}</g>`:''}</svg></span>`;
    const art = animalArt(kind,fur);
    const costume=dressed?costumeArt(variant):{tunic:'',head:'',shield:''};
    return `<span class="party-character costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body"><g class="character-tail">${art.tail}</g><g class="character-feet" fill="${art.paws}"><ellipse cx="59" cy="171" rx="17" ry="9"/><ellipse cx="101" cy="171" rx="17" ry="9"/></g>${art.body}${costume.tunic}<g class="character-arm character-arm-left">${art.armLeft}</g><g class="character-arm character-arm-right">${art.armRight}${costume.shield}</g><g class="character-head">${art.ears}<ellipse cx="80" cy="73" rx="43" ry="38" fill="${fur}"/>${art.mask}${art.muzzle}${classicFace}${art.whiskers}${classicMouths}${costume.head}</g></g><g class="character-excitement" fill="#e7b74b"><path d="m130 48 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM23 29l2-6 3 6 6 2-6 3-3 6-2-6-6-3Z"/><path d="M127 75h10M132 70v10" fill="none" stroke="#698cbc" stroke-width="3" stroke-linecap="round"/></g>${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${THEME==='animals'?flameArt(Math.min(99,Math.trunc(streak))):menorahArt(count)}</g>`:''}</svg></span>`;
  }
  globalThis.PartyCharacters = Object.freeze({html,describe,menorah,setup,get style(){return STYLE;},team:TEAM,teamOf:team,get count(){return COUNT;},get theme(){return THEME;}});
})();
