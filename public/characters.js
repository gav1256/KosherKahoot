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
  // 200 different animals: the first 50 are the classic set, 51-200 come from EXTRA
  // below. Characters 201-1000 are the same 200 again in four other colours.
  // Theme 'hanukkah' (the default): 1-25 Greek soldiers, 26-50 Maccabees (and the
  // same split in each later group of 50). Theme 'animals': no costumes, no sides.
  const TEAM = 25, GROUP = 50, MAX = 1000, SPECIES = 200;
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
    const name=STYLE==='kavpop'?kpName(id,lang):speciesLabels[lang][id % SPECIES];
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
  // KavPop! style (online site): 200 drawn animals, one picture each in
  // /animals/NNN.webp (made from the KavPop-200 set); 201-1000 are the recoloured
  // ones (scripts/recolor-animals.py). Each row: picture key,
  // English, Hebrew, French names. The code adds the movement and streak badges.
  const KP_ANIMALS = [["lion","Lion","אריה","Lion"],["elephant","Elephant","פיל","Éléphant"],["giraffe","Giraffe","ג׳ירפה","Girafe"],["penguin","Penguin","פינגווין","Manchot"],["red-fox","Red fox","שועל אדום","Renard roux"],["brown-owl","Brown owl","ינשוף חום","Hibou brun"],["koala","Koala","קואלה","Koala"],["zebra","Zebra","זברה","Zèbre"],["tiger","Tiger","טיגריס","Tigre"],["white-rabbit","White rabbit","ארנב לבן","Lapin blanc"],["brown-bear","Brown bear","דוב חום","Ours brun"],["monkey","Monkey","קוף","Singe"],["red-panda","Red panda","פנדה אדומה","Panda roux"],["giant-panda","Giant panda","פנדה ענק","Panda géant"],["raccoon","Raccoon","דביבון","Raton laveur"],["gray-wolf","Gray wolf","זאב אפור","Loup gris"],["skunk","Skunk","בואש","Mouffette"],["badger","Badger","גירית","Blaireau"],["otter","Otter","לוטרה","Loutre"],["beaver","Beaver","בונה","Castor"],["squirrel","Squirrel","סנאי","Écureuil"],["chipmunk","Chipmunk","סנאי מפוספס","Tamia"],["hedgehog","Hedgehog","קיפוד","Hérisson"],["porcupine","Porcupine","דורבן","Porc-épic"],["golden-retriever","Golden Retriever","גולדן רטריבר","Golden retriever"],["orange-tabby-cat","Orange tabby cat","חתול ג׳ינג׳י","Chat roux"],["black-and-white-cow","Black and white cow","פרה","Vache"],["pink-pig","Pink pig","חזיר ורוד","Cochon rose"],["sheep","Sheep","כבשה","Mouton"],["goat","Goat","עז","Chèvre"],["horse","Horse","סוס","Cheval"],["donkey","Donkey","חמור","Âne"],["rooster","Rooster","תרנגול","Coq"],["yellow-duck","Yellow duck","ברווז צהוב","Canard jaune"],["goose","Goose","אווז","Oie"],["turkey","Turkey","תרנגול הודו","Dinde"],["hippopotamus","Hippopotamus","היפופוטם","Hippopotame"],["rhinoceros","Rhinoceros","קרנף","Rhinocéros"],["cheetah","Cheetah","ברדלס","Guépard"],["leopard","Leopard","נמר","Léopard"],["black-panther","Black panther","פנתר שחור","Panthère noire"],["hyena","Hyena","צבוע","Hyène"],["warthog","Warthog","חזיר יבלות","Phacochère"],["gazelle","Gazelle","צבי","Gazelle"],["meerkat","Meerkat","סוריקטה","Suricate"],["gorilla","Gorilla","גורילה","Gorille"],["orangutan","Orangutan","אורנגאוטן","Orang-outan"],["mandrill","Mandrill","מנדריל","Mandrill"],["moose","Moose","אייל קורא","Élan"],["elk","Elk","אייל אדום","Wapiti"],["reindeer","Reindeer","אייל הצפון","Renne"],["spotted-fawn","Spotted fawn","עופר מנוקד","Faon tacheté"],["bison","Bison","ביזון","Bison"],["yak","Yak","יאק","Yack"],["highland-cow","Highland cow","פרה סקוטית","Vache des Highlands"],["ram","Ram","איל","Bélier"],["alpaca","Alpaca","אלפקה","Alpaga"],["llama","Llama","לאמה","Lama"],["camel","Camel","גמל","Chameau"],["ibex","Ibex","יעל","Bouquetin"],["polar-bear","Polar bear","דוב קוטב","Ours polaire"],["arctic-fox","Arctic fox","שועל ארקטי","Renard polaire"],["walrus","Walrus","ניבתן","Morse"],["harp-seal","Harp seal","כלב ים","Phoque"],["sea-lion","Sea lion","אריה ים","Otarie"],["narwhal","Narwhal","נרוול","Narval"],["beluga-whale","Beluga whale","לווייתן לבן","Béluga"],["orca","Orca","קטלן","Orque"],["puffin","Puffin","תוכי ים","Macareux"],["snowy-owl","Snowy owl","ינשוף שלג","Harfang des neiges"],["snow-leopard","Snow leopard","נמר שלג","Panthère des neiges"],["husky","Husky","האסקי","Husky"],["kangaroo","Kangaroo","קנגורו","Kangourou"],["wombat","Wombat","וומבט","Wombat"],["platypus","Platypus","ברווזן","Ornithorynque"],["echidna","Echidna","קיפודן","Échidné"],["tasmanian-devil","Tasmanian Devil","שטן טסמני","Diable de Tasmanie"],["quokka","Quokka","קווקה","Quokka"],["sugar-glider","Sugar glider","שוגר גליידר","Petit phalanger volant"],["dingo","Dingo","דינגו","Dingo"],["emu","Emu","אמו","Émeu"],["kookaburra","Kookaburra","קוקבורה","Kookaburra"],["cockatoo","Cockatoo","קקדו","Cacatoès"],["cassowary","Cassowary","קזואר","Casoar"],["scarlet-macaw","Scarlet macaw","מקאו אדום","Ara rouge"],["toucan","Toucan","טוקן","Toucan"],["flamingo","Flamingo","פלמינגו","Flamant rose"],["peacock","Peacock","טווס","Paon"],["bald-eagle","Bald eagle","עיט לבן ראש","Pygargue"],["peregrine-falcon","Peregrine falcon","בז נודד","Faucon pèlerin"],["blue-jay","Blue jay","עורבני כחול","Geai bleu"],["cardinal","Cardinal","קרדינל","Cardinal"],["green-parrot","Green parrot","תוכי ירוק","Perroquet vert"],["canary","Canary","כנרית","Canari"],["hummingbird","Hummingbird","יונק דבש","Colibri"],["kingfisher","Kingfisher","שלדג","Martin-pêcheur"],["pelican","Pelican","שקנאי","Pélican"],["stork","Stork","חסידה","Cigogne"],["swan","Swan","ברבור","Cygne"],["mallard","Mallard","ברכייה","Colvert"],["seagull","Seagull","שחף","Mouette"],["crow","Crow","עורב","Corbeau"],["pigeon","Pigeon","יונה","Pigeon"],["sparrow","Sparrow","דרור","Moineau"],["woodpecker","Woodpecker","נקר","Pic-vert"],["ostrich","Ostrich","יען","Autruche"],["quail","Quail","שליו","Caille"],["frog","Frog","צפרדע","Grenouille"],["toad","Toad","קרפדה","Crapaud"],["axolotl","Axolotl","אקסולוטל","Axolotl"],["salamander","Salamander","סלמנדרה","Salamandre"],["chameleon","Chameleon","זיקית","Caméléon"],["gecko","Gecko","שממית","Gecko"],["iguana","Iguana","איגואנה","Iguane"],["crocodile","Crocodile","תנין","Crocodile"],["tortoise","Tortoise","צב יבשה","Tortue"],["sea-turtle","Sea turtle","צב ים","Tortue de mer"],["bearded-dragon","Bearded dragon","דרקון מזוקן","Agame barbu"],["frilled-lizard","Frilled lizard","לטאת צווארון","Lézard à collerette"],["dolphin","Dolphin","דולפין","Dauphin"],["blue-whale","Blue whale","לווייתן כחול","Baleine bleue"],["shark","Shark","כריש","Requin"],["clownfish","Clownfish","דג ליצן","Poisson-clown"],["blue-tang","Blue tang","דג מנתח כחול","Chirurgien bleu"],["pufferfish","Pufferfish","אבו נפחא","Poisson-globe"],["anglerfish","Anglerfish","דג חכאי","Baudroie"],["manta-ray","Manta ray","טריגון מנטה","Raie manta"],["swordfish","Swordfish","דג חרב","Espadon"],["striped-lionfish","Striped lionfish","דג אריה","Poisson-lion"],["octopus","Octopus","תמנון","Pieuvre"],["squid","Squid","דיונון","Calmar"],["jellyfish","Jellyfish","מדוזה","Méduse"],["crab","Crab","סרטן","Crabe"],["lobster","Lobster","לובסטר","Homard"],["shrimp","Shrimp","שרימפס","Crevette"],["hermit-crab","Hermit crab","סרטן נזיר","Bernard-l’ermite"],["starfish","Starfish","כוכב ים","Étoile de mer"],["sea-urchin","Sea urchin","קיפוד ים","Oursin"],["goldfish","Goldfish","דג זהב","Poisson rouge"],["carp","Carp","קרפיון","Carpe"],["catfish","Catfish","שפמנון","Poisson-chat"],["honeybee","Honeybee","דבורה","Abeille"],["ladybug","Ladybug","פרת משה רבנו","Coccinelle"],["monarch-butterfly","Monarch butterfly","פרפר מונרך","Monarque"],["blue-dragonfly","Blue dragonfly","שפירית כחולה","Libellule bleue"],["grasshopper","Grasshopper","חגב","Sauterelle"],["praying-mantis","Praying mantis","גמל שלמה","Mante religieuse"],["red-ant","Red ant","נמלה אדומה","Fourmi rouge"],["stag-beetle","Stag beetle","חיפושית קרנן","Lucane"],["brown-moth","Brown moth","עש חום","Papillon de nuit"],["green-caterpillar","Green caterpillar","זחל ירוק","Chenille verte"],["snail","Snail","חילזון","Escargot"],["jumping-spider","Jumping spider","עכביש קופץ","Araignée sauteuse"],["hamster","Hamster","אוגר","Hamster"],["guinea-pig","Guinea pig","שרקן","Cochon d’Inde"],["mouse","Mouse","עכבר","Souris"],["chinchilla","Chinchilla","צ׳ינצ׳ילה","Chinchilla"],["ferret","Ferret","חמוס","Furet"],["mole","Mole","חפרפרת","Taupe"],["bat","Bat","עטלף","Chauve-souris"],["capybara","Capybara","קפיברה","Capybara"],["sloth","Sloth","עצלן","Paresseux"],["armadillo","Armadillo","ארמדיל","Tatou"],["giant-anteater","Giant anteater","נמלן ענק","Fourmilier géant"],["tapir","Tapir","טפיר","Tapir"],["ring-tailed-lemur","Ring tailed lemur","למור טבעתי","Maki catta"],["slow-loris","Slow loris","לוריס איטי","Loris lent"],["chimpanzee","Chimpanzee","שימפנזה","Chimpanzé"],["tamarin","Tamarin","טמרין","Tamarin"],["proboscis-monkey","Proboscis monkey","קוף חוטמני","Nasique"],["fennec-fox","Fennec fox","פנק","Fennec"],["lynx","Lynx","לינקס","Lynx"],["caracal","Caracal","קרקל","Caracal"],["serval","Serval","סרוול","Serval"],["jaguar","Jaguar","יגואר","Jaguar"],["cougar","Cougar","פומה","Puma"],["corgi","Corgi","קורגי","Corgi"],["dalmatian","Dalmatian","דלמטי","Dalmatien"],["beagle","Beagle","ביגל","Beagle"],["pug","Pug","פאג","Carlin"],["poodle","Poodle","פודל","Caniche"],["bulldog","Bulldog","בולדוג","Bouledogue"],["shiba-inu","Shiba Inu","שיבה אינו","Shiba inu"],["border-collie","Border Collie","בורדר קולי","Border collie"],["saint-bernard","Saint Bernard","סנט ברנרד","Saint-bernard"],["dachshund","Dachshund","תחש","Teckel"],["chihuahua","Chihuahua","צ׳יוואווה","Chihuahua"],["schnauzer","Schnauzer","שנאוצר","Schnauzer"],["siamese-cat","Siamese cat","חתול סיאמי","Chat siamois"],["black-cat","Black cat","חתול שחור","Chat noir"],["calico-cat","Calico cat","חתולה משולשת","Chat calico"],["white-persian-cat","White persian cat","חתול פרסי","Chat persan"],["tuxedo-cat","Tuxedo cat","חתול טוקסידו","Chat smoking"],["gray-tabby-cat","Gray tabby cat","חתול אפור","Chat tigré gris"],["sphynx-cat","Sphynx cat","חתול ספינקס","Chat sphynx"],["maine-coon-cat","Maine Coon Cat","מיין קון","Maine coon"],["red-eyed-tree-frog","Red eyed tree frog","אילנית אדומת עיניים","Rainette aux yeux rouges"],["pink-fairy-armadillo","Pink fairy armadillo","ארמדיל ורוד","Tatou rose"],["red-river-hog","Red river hog","חזיר נהר אדום","Potamochère roux"],["okapi","Okapi","אוקפי","Okapi"]];
  // Names without the colour, for the recoloured copies (201 and up): no blue "Pink pig".
  // Names of a real species, such as Red panda or Blue whale, stay.
  const KP_PLAIN = {'red-fox':['Fox','שועל','Renard'],'brown-owl':['Owl','ינשוף','Hibou'],'white-rabbit':['Rabbit','ארנב','Lapin'],'brown-bear':['Bear','דוב','Ours'],'gray-wolf':['Wolf','זאב','Loup'],'orange-tabby-cat':['Tabby cat','חתול מנומר','Chat tigré'],'black-and-white-cow':['Cow','פרה','Vache'],'pink-pig':['Pig','חזיר','Cochon'],'yellow-duck':['Duck','ברווז','Canard'],'black-panther':['Panther','פנתר','Panthère'],'scarlet-macaw':['Macaw','מקאו','Ara'],'blue-jay':['Jay','עורבני','Geai'],'green-parrot':['Parrot','תוכי','Perroquet'],'blue-dragonfly':['Dragonfly','שפירית','Libellule'],'red-ant':['Ant','נמלה','Fourmi'],'brown-moth':['Moth','עש','Papillon de nuit'],'green-caterpillar':['Caterpillar','זחל','Chenille'],'black-cat':['Cat','חתול','Chat'],'white-persian-cat':['Persian cat','חתול פרסי','Chat persan'],'gray-tabby-cat':['Striped cat','חתול מפוספס','Chat rayé'],'pink-fairy-armadillo':['Fairy armadillo','ארמדיל פיות','Tatou nain']};
  function kpName(id, lang) {
    const [key, en, he, fr] = KP_ANIMALS[id % SPECIES], names = id >= SPECIES && KP_PLAIN[key] || [en, he, fr];
    return names[lang === 'en' ? 0 : lang === 'fr' ? 2 : 1];
  }
  const kpFile = avatar => `/animals/${String(avatar + 1).padStart(3, '0')}.webp`;
  const kavpopArt = avatar => `<g class="character-body"><image class="kp-art" href="${kpFile(avatar)}" x="0" y="30" width="160" height="160" preserveAspectRatio="xMidYMax meet"/></g>`;
  const KP_SPARKS=`<g class="character-excitement" fill="none" stroke-linecap="round" stroke-width="5"><path d="M20 40 8 31M33 27 27 13M127 27l6-14" stroke="#2fe0c8"/><path d="M12 56-2 54M140 40l12-9" stroke="#ff5c8a"/></g>`;

  function html(avatarInteger,reaction='idle',streak=0) {
    if(!validId(avatarInteger))return pendingHTML();
    const avatar=avatarInteger;const variant=team(avatar),dressed=THEME==='hanukkah';
    const mood = knownReactions.has(reaction) ? reaction : 'idle';
    const count=candleCount(streak),hot=count>0;
    const kind = STYLE==='kavpop'?KP_ANIMALS[avatar % SPECIES][0]:species[avatar % SPECIES];
    const fur = coatFor(avatar);
    const costumeName=dressed?(variant===0?'greek':'chashmonai'):'none';
    if(STYLE==='kavpop')return `<span class="party-character style-kavpop costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true" style="--kp-delay:-${(avatar*0.37%2).toFixed(2)}s"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true">${kavpopArt(avatar)}${KP_SPARKS}${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${THEME==='animals'?flameArt(Math.min(99,Math.trunc(streak))):menorahArt(count)}</g>`:''}</svg></span>`;
    const art = animalArt(kind,fur);
    const costume=dressed?costumeArt(variant):{tunic:'',head:'',shield:''};
    return `<span class="party-character costume-${costumeName} reaction-${mood}${hot?' has-streak':''}${count===8?' has-festival-streak':''}" data-avatar="${avatar}" data-animal="${kind}" data-costume="${costumeName}" aria-hidden="true"><svg viewBox="0 0 160 190" focusable="false" aria-hidden="true"><g class="character-body"><g class="character-tail">${art.tail}</g><g class="character-feet" fill="${art.paws}"><ellipse cx="59" cy="171" rx="17" ry="9"/><ellipse cx="101" cy="171" rx="17" ry="9"/></g>${art.body}${costume.tunic}<g class="character-arm character-arm-left">${art.armLeft}</g><g class="character-arm character-arm-right">${art.armRight}${costume.shield}</g><g class="character-head">${art.ears}<ellipse cx="80" cy="73" rx="43" ry="38" fill="${fur}"/>${art.mask}${art.muzzle}${classicFace}${art.whiskers}${classicMouths}${costume.head}</g></g><g class="character-excitement" fill="#e7b74b"><path d="m130 48 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM23 29l2-6 3 6 6 2-6 3-3 6-2-6-6-3Z"/><path d="M127 75h10M132 70v10" fill="none" stroke="#698cbc" stroke-width="3" stroke-linecap="round"/></g>${hot?`<g class="character-menorah" transform="translate(106 3) scale(.29)">${THEME==='animals'?flameArt(Math.min(99,Math.trunc(streak))):menorahArt(count)}</g>`:''}</svg></span>`;
  }
  globalThis.PartyCharacters = Object.freeze({html,describe,menorah,setup,get style(){return STYLE;},team:TEAM,teamOf:team,max:MAX,get count(){return COUNT;},get theme(){return THEME;}});
})();
