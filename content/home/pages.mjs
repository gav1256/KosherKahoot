// The home page text in each language, for visitors and search engines.
// `node scripts/build-home.mjs` (also run by build-blog.mjs) turns this into
// public/home.html (Hebrew, /he), public/home-en.html (/en), home-yi.html (/yi)
// and home-fr.html (/fr). The bare address, /, shows the Hebrew page in Israel and the
// English one everywhere else (cloud/worker.mjs), so each language needs its own address. Each page has its own title, description and FAQ in its
// language, and points to the others with hreflang, so Google shows each searcher
// the version in their language.
// Only facts that are true on the site. Yiddish and French: please have a native
// speaker review.

export const HOME_PAGES = {
  he: {
    path: '/he', dir: 'rtl', name: 'עברית', ogLocale: 'he_IL',
    title: 'קו פופ! · KavPop! – חידון מסיבה בטלפון ובסמארטפון',
    description: 'קו פופ! – חידון מסיבה בעברית לכל קבוצה: משתתפים מצטרפים מהטלפון החכם או בשיחת טלפון רגילה (גם בלי סמארטפון ובלי אינטרנט), בוחרים חיה מתוך 200 ומתחרים בזמן אמת. עד 200 משתתפים.',
    aboutTitle: 'חידון מסיבה בטלפון ובסמארטפון',
    about: 'קו פופ! הוא חידון חי לאירועים: המנחה מציג את השאלות על מסך גדול, והמשתתפים עונים מהטלפון החכם עם קוד בן 6 ספרות, או בשיחת טלפון רגילה, בלי אפליקציה. כל משתתף בוחר חיה מתוך 200, צובר נקודות על מהירות ורצף, ורואה את טבלת המובילים.',
    steps: [['פותחים משחק', 'כותבים שאלות או פותחים קובץ שמור.'], ['כולם מצטרפים', 'בסמארטפון עם הקוד, או בשיחת טלפון.'], ['משחקים', 'שאלות על המסך, תשובות מהטלפון, טבלת מובילים.']],
    faqTitle: 'שאלות נפוצות',
    faq: [
      ['איך משתתפים מצטרפים למשחק?', 'מהטלפון החכם: נכנסים ל-kavpop.com ומקלידים את הקוד בן 6 הספרות שעל המסך. או בשיחת טלפון רגילה: מתקשרים למספר שעל המסך ומקישים את הקוד.'],
      ['צריך להוריד אפליקציה?', 'לא. משחקים מהדפדפן בטלפון, או בשיחת טלפון רגילה בלי אינטרנט בכלל.'],
      ['אפשר לשחק בלי סמארטפון?', 'כן. משתתף בטלפון רגיל עונה בהקשה על 1 עד 4, ומופיע בטבלת המובילים כמו כולם. ההצטרפות בטלפון חינם במשחקים קטנים, ובמשחקים גדולים משלמים רק על טלפונים שהצטרפו.'],
      ['כמה משתתפים יכולים לשחק?', 'עד 200 משתתפים במשחק. משחק חינם מתאים עד 200 משתתפים מהדפדפן.'],
      ['באילו שפות?', 'עברית, אנגלית, יידיש וצרפתית. אפשר לכתוב כל שאלה בכמה שפות, וכל משתתף בוחר את השפה שלו.'],
      ['למה זה מתאים?', 'מסיבות משפחתיות, בר ובת מצווה, חתונות, ערבי חברה, כיתות, בתי כנסת וקהילות, ומסיבות חג.'],
      ['אפשר להוסיף תמונות לשאלות?', 'כן. לכל שאלה אפשר להוסיף תמונה, והיא נחשפת לאט על המסך בזמן שהשעון רץ.'],
      ['אפשר להשתתף מטלפון כשר?', 'זה אמור לעבוד אם אפשר להתקשר מהקו למספר של המשחק: מתקשרים, מקישים את הקוד ועונים בהקשה על 1 עד 4. חלק מהקווים הכשרים חוסמים מספרים, לכן עשו שיחת ניסיון לפני האירוע.'],
    ],
    guide: ['מדריך: חידון בטלפון כשר', '/blog/chidon-betelefon-kasher'],
    blog: 'לבלוג: מדריכים ורעיונות לחידונים', prices: 'מחירים',
    noscript: 'יש להפעיל JavaScript · Please enable JavaScript.',
  },
  en: {
    path: '/en', dir: 'ltr', name: 'English', ogLocale: 'en_US',
    title: 'KavPop! – Live party quiz by phone call or smartphone',
    description: 'KavPop! is a live party quiz for any group: players join from a smartphone or by a regular phone call (no smartphone or internet needed), pick one of 200 animals and compete in real time. Up to 200 players.',
    aboutTitle: 'A party quiz everyone can join, by phone or smartphone',
    about: 'KavPop! is a live quiz for events: the host shows questions on a big screen, and players answer from a smartphone with a 6-digit code, or by a regular phone call, with no app. Each player picks one of 200 animals, scores for speed and streaks, and climbs the leaderboard.',
    steps: [['Open a game', 'Write questions or open a saved file.'], ['Everyone joins', 'On a smartphone with the code, or by a phone call.'], ['Play', 'Questions on the screen, answers from the phone, a leaderboard.']],
    faqTitle: 'Questions and answers',
    faq: [
      ['How do players join?', 'From a smartphone: go to kavpop.com and type the 6-digit code on the screen. Or by a regular phone call: dial the number on the screen and type the code.'],
      ['Do players need an app?', "No. Players use the phone's browser, or a regular phone call with no internet at all."],
      ['Can people play without a smartphone?', 'Yes. A player on a basic phone answers by pressing 1 to 4 and shows on the leaderboard like everyone else. Phone dial-in is free in small games; in bigger ones you pay only for the phones that joined.'],
      ['How many players can join?', 'Up to 200 players per game. A free game is for up to 200 players in the browser.'],
      ['Which languages?', 'Hebrew, English, Yiddish and French. Each question can be written in several languages, and each player picks their own.'],
      ['What is it good for?', 'Family parties, bar and bat mitzvahs, weddings, office events, classrooms, synagogues and communities, and holiday parties.'],
      ['Can questions have pictures?', 'Yes. Any question can have a picture, which is slowly revealed on screen as the clock runs.'],
      ['Does it work on a kosher phone?', 'It should, if the line can call the game number: players call, type the code and answer by pressing 1 to 4. Some kosher lines block numbers, so make a test call before the event.'],
    ],
    guide: ['Guide: a quiz on kosher phones', '/blog/quiz-on-kosher-phones'],
    blog: 'Blog: quiz guides and ideas', prices: 'Prices',
    noscript: 'Please enable JavaScript.',
  },
  yi: {
    path: '/yi', dir: 'rtl', name: 'ייִדיש', ogLocale: null,
    title: 'קו פופ! · KavPop! – א חידון־שפיל מיטן טעלעפאן אדער סמארטפאן',
    description: 'קו פופ! – א לעבעדיגער חידון פאר יעדע גרופע: די שפילער קומען אריין פונעם סמארטפאן אדער מיט א פשוט׳ן טעלעפאן־רוף (אן סמארטפאן און אן אינטערנעט), קלייבן אויס א חיה פון 200 און פארמעסטן זיך גלייך. ביז 200 שפילער.',
    aboutTitle: 'א חידון פאר יעדן, מיטן טעלעפאן אדער סמארטפאן',
    about: 'קו פופ! איז א לעבעדיגער חידון פאר שמחות און אסיפות: דער פירער ווייזט די פראגעס אויף א גרויסן סקרין, און די שפילער ענטפערן פונעם סמארטפאן מיט א קאד פון 6 ציפערן, אדער מיט א פשוט׳ן טעלעפאן־רוף, אן קיין אפליקאציע. יעדער שפילער קלייבט אויס א חיה פון 200, באקומט פונקטן פאר שנעלקייט און פאר ריכטיגע ענטפערס נאכאנאנד, און זעט די טאבעלע פון די פירנדע.',
    steps: [['עפנט א שפיל', 'שרייבט פראגעס אדער עפנט א געהיטענע טעקע.'], ['אלע קומען אריין', 'מיטן סמארטפאן מיטן קאד, אדער מיט א טעלעפאן־רוף.'], ['מען שפילט', 'פראגעס אויפן סקרין, ענטפערס פונעם טעלעפאן, א טאבעלע פון די פירנדע.']],
    faqTitle: 'אפטע פראגעס',
    faq: [
      ['ווי אזוי קומען די שפילער אריין אין שפיל?', 'פונעם סמארטפאן: גייט אריין אויף kavpop.com און טייפט אריין דעם קאד פון 6 ציפערן וואס שטייט אויפן סקרין. אדער מיט א פשוט׳ן טעלעפאן־רוף: רופט דעם נומער אויפן סקרין און דריקט אריין דעם קאד.'],
      ['דארף מען אראפלאדן אן אפליקאציע?', 'ניין. מען שפילט פונעם בראוזער אויפן טעלעפאן, אדער מיט א פשוט׳ן טעלעפאן־רוף, גאר אן אינטערנעט.'],
      ['קען מען שפילן אן א סמארטפאן?', 'יא. א שפילער מיט א פשוט׳ן טעלעפאן ענטפערט מיטן דריקן 1 ביז 4, און ווערט געוויזן אין דער טאבעלע פונקט ווי אלע אנדערע. אריינקומען מיטן טעלעפאן איז אומזיסט אין קליינע שפילן, און אין גרעסערע צאלט מען נאר פאר די טעלעפאנען וואס זענען אריין.'],
      ['וויפיל שפילער קענען זיך באטייליגן?', 'ביז 200 שפילער אין א שפיל. אן אומזיסטע שפיל איז פאר ביז 200 שפילער פונעם בראוזער.'],
      ['אין וועלכע שפראכן?', 'עברית, ענגליש, אידיש און פראנצויזיש. יעדע פראגע קען מען שרייבן אין עטלעכע שפראכן, און יעדער שפילער קלייבט אויס זיין שפראך.'],
      ['פאר וואס פאסט עס?', 'משפחה־שמחות, בר מצוה און בת מצוה, חתונות, פירמע־אווענטן, קלאסן, שולן און קהילות, און יום־טוב שמחות.'],
      ['קען מען צולייגן בילדער צו די פראגעס?', 'יא. צו יעדע פראגע קען מען צולייגן א בילד, און עס ווערט פאמעלעך אנטפלעקט אויפן סקרין בשעת דער זייגער לויפט.'],
      ['ארבעט עס אויף א כשר׳ן טעלעפאן?', 'עס דארף ארבעטן אויב די ליניע לאזט רופן דעם נומער פון דער שפיל: מען רופט, מען דריקט אריין דעם קאד און מען ענטפערט מיט 1 ביז 4. געוויסע כשר׳ע ליניעס בלאקירן נומערן, מאכט דערפאר א פראבע־רוף פאר דער שמחה.'],
    ],
    guide: ['אנווייזונג: א חידון מיט כשר׳ע טעלעפאנען', '/blog/chidon-kosher-telefon-yiddish'],
    blog: 'צום בלאג: אנווייזונגען און אידייען פאר חידונים', prices: 'פרייזן',
    noscript: 'ביטע שאלט איין JavaScript · Please enable JavaScript.',
  },
  fr: {
    path: '/fr', dir: 'ltr', name: 'Français', ogLocale: 'fr_FR',
    title: 'KavPop! – Quiz de soirée en direct, par appel ou smartphone',
    description: 'KavPop! est un quiz en direct pour tous les groupes : les joueurs participent depuis un smartphone ou par un simple appel téléphonique (sans smartphone ni internet), choisissent un des 200 animaux et s’affrontent en temps réel. Jusqu’à 200 joueurs.',
    aboutTitle: 'Un quiz de soirée pour tous, par téléphone ou smartphone',
    about: 'KavPop! est un quiz en direct pour vos événements : l’animateur affiche les questions sur un grand écran, et les joueurs répondent depuis leur smartphone avec un code à 6 chiffres, ou par un simple appel téléphonique, sans application. Chaque joueur choisit un des 200 animaux, gagne des points pour sa rapidité et ses séries, et grimpe au classement.',
    steps: [['Ouvrez une partie', 'Écrivez vos questions ou ouvrez un fichier enregistré.'], ['Tout le monde rejoint', 'Sur smartphone avec le code, ou par un appel téléphonique.'], ['Jouez', 'Les questions à l’écran, les réponses au téléphone, et un classement.']],
    faqTitle: 'Questions fréquentes',
    faq: [
      ['Comment les joueurs rejoignent-ils la partie ?', 'Depuis un smartphone : allez sur kavpop.com et tapez le code à 6 chiffres affiché à l’écran. Ou par un simple appel : composez le numéro affiché à l’écran et tapez le code.'],
      ['Faut-il installer une application ?', 'Non. On joue dans le navigateur du téléphone, ou par un simple appel téléphonique, sans internet.'],
      ['Peut-on jouer sans smartphone ?', 'Oui. Un joueur sur un téléphone classique répond en appuyant sur les touches 1 à 4, et apparaît au classement comme tout le monde. La participation par téléphone est gratuite dans les petites parties ; dans les plus grandes, vous ne payez que les téléphones qui ont rejoint.'],
      ['Combien de joueurs peuvent participer ?', 'Jusqu’à 200 joueurs par partie. Une partie gratuite accueille jusqu’à 200 joueurs dans le navigateur.'],
      ['Dans quelles langues ?', 'Hébreu, anglais, yiddish et français. Chaque question peut être écrite en plusieurs langues, et chaque joueur choisit la sienne.'],
      ['Pour quelles occasions ?', 'Fêtes de famille, bar et bat mitzvah, mariages, soirées d’entreprise, salles de classe, synagogues et communautés, et fêtes juives.'],
      ['Peut-on ajouter des images aux questions ?', 'Oui. Chaque question peut avoir une image, qui se dévoile peu à peu à l’écran pendant que le chrono tourne.'],
      ['Est-ce que ça marche avec un téléphone kasher ?', 'Cela devrait marcher si la ligne peut appeler le numéro du jeu : on appelle, on tape le code et on répond avec les touches 1 à 4. Certaines lignes kasher bloquent des numéros : faites un appel d’essai avant l’événement.'],
    ],
    guide: ['Guide : un quiz avec des téléphones kasher', '/blog/quiz-telephone-kasher'],
    blog: 'Blog : guides et idées de quiz', prices: 'Tarifs',
    noscript: 'Veuillez activer JavaScript.',
  },
};
// Google shows this version to searchers whose language is none of the above.
export const X_DEFAULT = 'en';
