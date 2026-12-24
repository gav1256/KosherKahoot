(() => {
  'use strict';
  const SESSION_KEY = 'partyline.web.session';
  const LANGUAGE_KEY = 'partyline.player.language';
  const ui = {
    en: {
      full: 'This room already has 50 players. Ask your host about joining the next game.',
      footer: 'Rosenthal Channukah · A little light. A lot of together.', welcome: 'YOU’RE INVITED', joinTitle: 'Good company.\nGreat questions.', joinIntro: 'Grab a name, join the room, and let’s play.', name: 'Your name', namePlaceholder: 'What should we call you?', join: 'Let’s play →', joining: 'Joining the room…', privacy: 'Your name appears on the game screen. Got disconnected? Join again with the same name to keep your points.', nameRequired: 'Enter a name to join (up to 40 characters).', connecting: 'Finding your place…', online: 'You’re connected', offline: 'Reconnecting… keep this page open', retry: 'Try again', score: 'POINTS', streak: 'STREAK', waitingTitle: 'You’re in!', waitingIntro: 'Get comfortable. Your host will start the next question.', people: 'players in the room', question: 'QUESTION', seconds: 'sec', choose: 'Tap one answer.', locked: 'Answer locked. Let’s see how you did!', sending: 'Locking your answer…', closed: 'Time’s up! Waiting for the reveal.', noAnswer: 'No answer this round', correct: 'You got it!', incorrect: 'Next one’s yours.', resultPending: 'Waiting for the answer reveal.', correctAnswer: 'Correct answer', yourAnswer: 'Your answer', next: 'Stay here. The next question is on its way.', scoresTitle: 'The leaderboard', scoresIntro: 'A little friendly competition.', finished: 'That’s a wrap!', finishedIntro: 'Thanks for being part of the party.', empty: 'Scores will appear here after the first round.', image: 'Current question image', session: 'Your place is saved on this browser. Reopen the join link to reconnect.', expired: 'Your saved place has expired or a new game has started. Enter your name to join again.', forbidden: 'Ask the host to check the join link, then try again.', noGame: 'The room isn’t ready yet. Ask your host to open a game, then try again.', rate: 'A few too many requests. Wait a moment, then try again.', network: 'Can’t reach the game. Check your connection; we’ll keep trying.', joinFailed: 'Couldn’t join. Check your name, then try again.', answerFailed: 'The answer could not be confirmed. Keep this page open while we check your saved answer.', answerClosed: 'This question has closed or changed. Waiting for the latest game state.', answerUncertain: 'Checking your answer… your first choice stays locked.', ready: 'Ready when you are', rank: 'Rank', unavailable: 'The game is updating. Please stay here.', preview: 'Waiting for your host'
    },
    he: {
      full: 'בחדר כבר יש 50 משתתפים. אפשר לברר עם המנחה מתי יתחיל המשחק הבא.',
      footer: 'חנוכה של רוזנטל · מאירים את המשחק ביחד.', welcome: 'מוזמנים לשחק', joinTitle: 'חברה טובה.\nשאלות מעולות.', joinIntro: 'בוחרים שם, מצטרפים לחדר ומתחילים לשחק.', name: 'השם שלך', namePlaceholder: 'איך לקרוא לך?', join: 'מתחילים לשחק ←', joining: 'מצטרפים לחדר…', privacy: 'השם שלך יופיע על מסך המשחק. התנתקת? מצטרפים שוב עם אותו שם וממשיכים עם הנקודות.', nameRequired: 'יש להזין שם באורך של עד 40 תווים.', connecting: 'מחפשים את המקום שלך…', online: 'מחוברים למשחק', offline: 'מתחברים מחדש… כדאי להשאיר את העמוד פתוח', retry: 'לנסות שוב', score: 'נקודות', streak: 'רצף הצלחות', waitingTitle: 'הצטרפת למשחק!', waitingIntro: 'אפשר להתרווח. המנחה יתחיל את השאלה הבאה.', people: 'משתתפים בחדר', question: 'שאלה', seconds: 'שנ׳', choose: 'בוחרים תשובה אחת.', locked: 'התשובה ננעלה. עוד רגע מגלים!', sending: 'נועלים את התשובה…', closed: 'הזמן נגמר! מחכים לחשיפת התשובה.', noAnswer: 'לא נבחרה תשובה בסיבוב הזה', correct: 'תשובה נכונה!', incorrect: 'בשאלה הבאה נצליח.', resultPending: 'מחכים לחשיפת התשובה.', correctAnswer: 'התשובה הנכונה', yourAnswer: 'התשובה שלך', next: 'נשארים כאן. השאלה הבאה כבר בדרך.', scoresTitle: 'טבלת המובילים', scoresIntro: 'קצת תחרות ידידותית.', finished: 'היה כיף ביחד!', finishedIntro: 'תודה שהצטרפת למשחק.', empty: 'הניקוד יופיע כאן אחרי הסיבוב הראשון.', image: 'תמונת השאלה הנוכחית', session: 'המקום שלך נשמר בדפדפן הזה. אפשר לפתוח שוב את קישור ההצטרפות כדי להתחבר מחדש.', expired: 'המקום השמור שלך פג או שהתחיל משחק חדש. יש להזין שם ולהצטרף שוב.', forbidden: 'בקשו מהמנחה לבדוק את קישור ההצטרפות ונסו שוב.', noGame: 'החדר עדיין לא מוכן. אפשר לבקש מהמנחה לפתוח משחק ולנסות שוב.', rate: 'נשלחו יותר מדי בקשות. כדאי להמתין רגע ולנסות שוב.', network: 'אין חיבור למשחק. כדאי לבדוק את האינטרנט; נמשיך לנסות להתחבר.', joinFailed: 'לא הצלחנו להצטרף. בדקו את השם ונסו שוב.', answerFailed: 'עדיין לא הצלחנו לאשר את התשובה. כדאי להשאיר את העמוד פתוח בזמן שנבדוק אם נשמרה.', answerClosed: 'השאלה נסגרה או התחלפה. מחכים לעדכון המשחק.', answerUncertain: 'בודקים את התשובה… הבחירה הראשונה נשארת נעולה.', ready: 'מוכנים להתחיל', rank: 'מקום', unavailable: 'המשחק מתעדכן. כדאי להישאר כאן.', preview: 'מחכים למנחה'
    }
  };
  const root = document.getElementById('player');
  const languageButton = document.getElementById('language');
  const characterLabels = {
    en: { self: 'Your game character', player: 'Player character', fast: 'Lightning quick!', happy: 'Nicely done!', sad: 'A fresh start. You’ve got this!', wrong: 'A little wobble. On to the next one!' },
    he: { self: 'הדמות שלך במשחק', player: 'דמות המשתתף', fast: 'תשובה במהירות הבזק!', happy: 'כל הכבוד!', sad: 'מתחילים מחדש. בשאלה הבאה נצליח!', wrong: 'טלטלה קטנה, וממשיכים לשאלה הבאה!' }
  };
  const animalText = {
    en: { title: 'Choose your party animal', intro: 'Pick a free animal. It will be yours for this game.', untilStart: 'You can choose until the host starts the game.', automatic: 'When time runs out, we’ll save you an available animal automatically.', time: 'Time to choose', assigning: 'Saving your animal…', pending: 'Choosing an animal', more: 'Show more animals', available: 'available', choose: 'Choose', taken: 'That animal was just chosen, or your time ended. Pick another available animal if there’s still time.', checking: 'Checking your choice… keep this page open.', retry: 'Your animal hasn’t been saved yet. Pick an available animal to try again.', empty: 'Refreshing the available animals…', questionTime: 'Question time remaining', podium: 'A place on the podium. Brilliant playing!', thanks: 'Thanks for being part of the party!' },
    he: { title: 'בוחרים את חיית המסיבה שלך', intro: 'בוחרים חיה פנויה. היא תלווה אותך במשחק הזה.', untilStart: 'אפשר לבחור עד שהמנחה מתחיל את המשחק.', automatic: 'כשהזמן ייגמר, נשמור לך חיה פנויה באופן אוטומטי.', time: 'זמן לבחירה', assigning: 'שומרים לך חיה…', pending: 'בוחרים חיה', more: 'להציג חיות נוספות', available: 'פנויות', choose: 'לבחור', taken: 'החיה כבר נבחרה, או שזמן הבחירה נגמר. אם נשאר זמן, אפשר לבחור חיה פנויה אחרת.', checking: 'בודקים את הבחירה… כדאי להשאיר את העמוד פתוח.', retry: 'החיה שלך עדיין לא נשמרה. אפשר לבחור חיה פנויה ולנסות שוב.', empty: 'מרעננים את רשימת החיות הפנויות…', questionTime: 'הזמן שנותר לשאלה', podium: 'מקום על דוכן המנצחים. כל הכבוד!', thanks: 'תודה שהצטרפת לחגיגה!' }
  };
  const festivalText = {
    en: { inRow: 'in a row', candles: 'candles lit', title: 'Eight bright answers!', bonus: 'Menorah Bonus +800', explain: 'Each correct answer lights a candle. Reach eight in a row for an extra 800 points, once per streak. After a miss, a new run of eight can earn it again.', incorrect: 'Incorrect answer' },
    he: { inRow: 'ברצף', candles: 'נרות דולקים', title: 'שמונה תשובות מאירות!', bonus: 'בונוס חנוכייה: 800+ נקודות', explain: 'כל תשובה נכונה מדליקה נר. שמונה תשובות ברצף מזכות ב־800 נקודות נוספות, פעם אחת בכל רצף. אחרי טעות, אפשר לזכות שוב ברצף חדש של שמונה.', incorrect: 'תשובה שגויה' }
  };
  const costumeText = {
    en: { greek: 'Greek Soldiers', chashmonai: 'Hashmonayim', hint: 'Pick either team. Tap a team again to see both.' },
    he: { greek: 'חיילים יוונים', chashmonai: 'חשמונאים', hint: 'אפשר לבחור משני המחנות. לחיצה נוספת על המחנה מציגה שוב את שניהם.' }
  };
  const resultText = {
    en: { correct: 'Yes! Light it up!', wrong: 'Oops! A fresh start.', growing: 'Another right answer. Another bright candle.', full: 'All eight lights are glowing. Keep it going!', restart: 'Zero lights. Your next right answer starts a fresh streak.', correctPlain: 'Yes! Correct!', streak: 'Keep the streak going for bonus points.', reset: 'Streak reset. Your next right answer starts a new one.' },
    he: { correct: 'יש! מדליקים עוד נר!', wrong: 'אופס! מתחילים מחדש.', growing: 'עוד תשובה נכונה, עוד נר מאיר.', full: 'כל שמונת הנרות דולקים. ממשיכים להאיר!', restart: 'אפס נרות דולקים. התשובה הנכונה הבאה פותחת רצף חדש.', correctPlain: 'יש! תשובה נכונה!', streak: 'ממשיכים ברצף ומקבלים נקודות בונוס.', reset: 'הרצף התאפס. התשובה הנכונה הבאה פותחת רצף חדש.' }
  };
  // Yiddish (falls back to Hebrew for anything missing). Please have a native speaker review.
  ui.yi = { ...ui.he,
    full: 'אין דעם צימער זענען שוין דא 50 שפילער. פרעגט דעם באלעבאס ווען עס הייבט זיך אן די קומענדיגע שפיל.',
    welcome: 'איר זענט איינגעלאדנט', joinTitle: 'גוטע חברה.\nגוטע פראגעס.', joinIntro: 'שרייבט א נאמען, קומט אריין, און לאמיר שפילן.',
    name: 'אייער נאמען', namePlaceholder: 'ווי זאלן מיר אייך רופן?', join: 'לאמיר שפילן ←', joining: 'מען גייט אריין…',
    privacy: 'אייער נאמען וועט זיך ווייזן אויפן שפיל־סקרין. אויסגעפאלן? קומט צוריק מיטן זעלבן נאמען און איר האלט די פונקטן.',
    nameRequired: 'שרייבט א נאמען (ביז 40 אותיות).', connecting: 'מען זוכט אייער פלאץ…', online: 'איר זענט פארבונדן', offline: 'מען פארבינדט זיך ווידער… לאזט אפן דעם בלאט',
    retry: 'פרובירט נאכאמאל', score: 'פונקטן', streak: 'נאכאנאנד', waitingTitle: 'איר זענט אינעווייניג!', waitingIntro: 'מאכט אייך באקוועם. דער באלעבאס וועט אנהייבן די קומענדיגע פראגע.',
    people: 'שפילער אין צימער', question: 'פראגע', seconds: 'סעק׳', choose: 'קלויבט איין ענטפער.', locked: 'דער ענטפער איז פארשפארט. לאמיר זען!',
    sending: 'מען פארשפארט אייער ענטפער…', closed: 'די צייט איז אויס! מען ווארט אויפן ענטפער.', noAnswer: 'קיין ענטפער די רונדע', correct: 'ריכטיג!', incorrect: 'די קומענדיגע איז אייערע.',
    resultPending: 'מען ווארט אויפן ריכטיגן ענטפער.', correctAnswer: 'דער ריכטיגער ענטפער', yourAnswer: 'אייער ענטפער', next: 'בלייבט דא. די קומענדיגע פראגע קומט באלד.',
    scoresTitle: 'די פירנדע', scoresIntro: 'א ביסל פריינטליכע קאנקורענץ.', finished: 'דאס איז געווען די שפיל!', finishedIntro: 'א דאנק פארן מיטשפילן.',
    empty: 'די פונקטן וועלן זיך ווייזן נאך דער ערשטער רונדע.', image: 'בילד פון דער פראגע', session: 'אייער פלאץ איז געהאלטן אין דעם בלעטערער. עפנט ווידער דעם לינק כדי צוריקצוקומען.',
    expired: 'אייער פלאץ איז אויסגעגאנגען אדער עס האט זיך אנגעהויבן א נייע שפיל. שרייבט א נאמען און קומט אריין נאכאמאל.',
    forbidden: 'בעט דעם באלעבאס צו קאנטראלירן דעם לינק, און פרובירט נאכאמאל.', noGame: 'דער צימער איז נאך נישט גרייט. בעט דעם באלעבאס עפענען א שפיל און פרובירט נאכאמאל.',
    rate: 'צו פיל בקשות. ווארט א מינוט און פרובירט נאכאמאל.', network: 'מען קען נישט דערגרייכן די שפיל. קוקט אייער אינטערנעט; מיר פרובירן ווייטער.',
    joinFailed: 'מען האט נישט געקענט אריינגיין. קוקט דעם נאמען און פרובירט נאכאמאל.', answerFailed: 'דער ענטפער איז נאך נישט באשטעטיגט. לאזט אפן דעם בלאט ביז מיר קאנטראלירן.',
    answerClosed: 'די פראגע איז פארמאכט אדער געטוישט. מען ווארט אויף א דערהיינטיגונג.', answerUncertain: 'מען קאנטראלירט אייער ענטפער… אייער ערשטע ברירה בלייבט.',
    ready: 'גרייט ווען איר זענט', rank: 'פלאץ', unavailable: 'די שפיל ווערט דערהיינטיגט. בלייבט דא.', preview: 'מען ווארט אויפן באלעבאס' };
  characterLabels.yi = { ...characterLabels.he, self: 'אייער פיגור אין דער שפיל', player: 'שפילער׳ס פיגור', fast: 'בליץ־שנעל!', happy: 'יישר כח!', sad: 'מען הייבט אן פון פריש. איר קענט עס!', wrong: 'א קליינער שטרויכל. ווייטער!' };
  animalText.yi = { ...animalText.he, title: 'קלויבט אייער חיה', intro: 'קלויבט א פרייע חיה. זי וועט זיין אייערע פאר דער שפיל.', untilStart: 'מען קען קלייבן ביז דער באלעבאס הייבט אן.',
    automatic: 'ווען די צייט ענדיגט זיך, וועלן מיר אייך געבן א פרייע חיה.', time: 'צייט צו קלייבן', assigning: 'מען היט אפ אייער חיה…', pending: 'מען קלויבט א חיה',
    more: 'ווייזט מער חיות', available: 'פריי', choose: 'קלויבט', taken: 'די חיה איז שוין גענומען, אדער די צייט איז אויס. קלויבט אן אנדערע אויב עס איז נאך דא צייט.',
    checking: 'מען קאנטראלירט… לאזט אפן דעם בלאט.', retry: 'אייער חיה איז נאך נישט אפגעהיטן. קלויבט נאכאמאל.', empty: 'מען דערהיינטיגט די פרייע חיות…',
    questionTime: 'צייט וואס בלייבט פאר דער פראגע', podium: 'א פלאץ אויפן פאדיום. שיין געשפילט!', thanks: 'א דאנק פארן מיטשפילן!' };
  festivalText.yi = { ...festivalText.he, inRow: 'נאכאנאנד', candles: 'ליכט ברענען', title: 'אכט ליכטיגע ענטפערס!', bonus: 'מנורה־באנוס +800', incorrect: 'נישט ריכטיג',
    explain: 'יעדער ריכטיגער ענטפער צינדט א ליכט. אכט נאכאנאנד ברענגט 800 עקסטערע פונקטן, איינמאל פאר יעדן ראנד. נאך א טעות קען מען עס ווידער פארדינען.' };
  costumeText.yi = { ...costumeText.he, greek: 'יווָנישע סאלדאטן', chashmonai: 'חשמונאים', hint: 'מען קען קלייבן פון ביידע זייטן. דריקט נאכאמאל צו זען ביידע.' };
  resultText.yi = { ...resultText.he, correct: 'יא! צינדט אן!', wrong: 'אוי! מען הייבט אן פון פריש.', growing: 'נאך א ריכטיגער ענטפער, נאך א ליכט.', full: 'אלע אכט ליכט ברענען. ווייטער אזוי!',
    restart: 'קיין ליכט. דער קומענדיגער ריכטיגער ענטפער הייבט אן א נייעם ראנד.', correctPlain: 'יא! ריכטיג!', streak: 'האלט ווייטער נאכאנאנד פאר באנוס פונקטן.', reset: 'דער ראנד איז אויס. דער קומענדיגער ריכטיגער ענטפער הייבט אן א נייעם.' };
  // French (falls back to English for anything missing). Please have a native speaker review.
  ui.fr = { ...ui.en,
    full: 'Cette salle compte déjà 50 joueurs. Demandez à l’animateur quand commence la prochaine partie.',
    footer: 'KavPop!', welcome: 'VOUS ÊTES INVITÉ', joinTitle: 'Bonne compagnie.\nSuper questions.', joinIntro: 'Choisissez un nom, entrez dans la salle et jouons.', name: 'Votre nom', namePlaceholder: 'Comment vous appeler ?', join: 'On joue →', joining: 'Entrée dans la salle…',
    privacy: 'Votre nom apparaît sur l’écran du jeu. Déconnecté ? Revenez avec le même nom pour garder vos points.', nameRequired: 'Entrez un nom pour jouer (40 caractères max.).', connecting: 'On cherche votre place…', online: 'Vous êtes connecté', offline: 'Reconnexion… gardez cette page ouverte',
    retry: 'Réessayer', score: 'POINTS', streak: 'SÉRIE', waitingTitle: 'Vous êtes dedans !', waitingIntro: 'Installez-vous. L’animateur lance bientôt la prochaine question.', people: 'joueurs dans la salle', question: 'QUESTION', seconds: 's', choose: 'Touchez une réponse.',
    locked: 'Réponse verrouillée. Voyons le résultat !', sending: 'Verrouillage de votre réponse…', closed: 'Temps écoulé ! On attend la réponse.', noAnswer: 'Pas de réponse cette fois', correct: 'Bravo !', incorrect: 'La prochaine sera la bonne.',
    resultPending: 'On attend la bonne réponse.', correctAnswer: 'Bonne réponse', yourAnswer: 'Votre réponse', next: 'Restez ici. La prochaine question arrive.', scoresTitle: 'Le classement', scoresIntro: 'Un peu de compétition amicale.', finished: 'C’est terminé !', finishedIntro: 'Merci d’avoir participé à la fête.',
    empty: 'Les scores apparaîtront après la première manche.', image: 'Image de la question', session: 'Votre place est gardée sur ce navigateur. Rouvrez le lien pour vous reconnecter.', expired: 'Votre place a expiré ou une nouvelle partie a commencé. Entrez votre nom pour rejouer.',
    forbidden: 'Demandez à l’animateur de vérifier le lien, puis réessayez.', noGame: 'La salle n’est pas encore prête. Demandez à l’animateur d’ouvrir une partie.', rate: 'Trop de demandes. Attendez un instant, puis réessayez.', network: 'Impossible de joindre le jeu. Vérifiez votre connexion ; on continue d’essayer.',
    joinFailed: 'Impossible de rejoindre. Vérifiez votre nom, puis réessayez.', answerFailed: 'La réponse n’a pas pu être confirmée. Gardez cette page ouverte pendant la vérification.', answerClosed: 'Cette question est fermée ou a changé. On attend la mise à jour.', answerUncertain: 'Vérification de votre réponse… votre premier choix reste verrouillé.',
    ready: 'Prêt quand vous l’êtes', rank: 'Rang', unavailable: 'Le jeu se met à jour. Restez ici.', preview: 'On attend l’animateur' };
  characterLabels.fr = { ...characterLabels.en, self: 'Votre personnage', player: 'Personnage du joueur', fast: 'Rapide comme l’éclair !', happy: 'Bien joué !', sad: 'On repart à zéro. Vous allez y arriver !', wrong: 'Petit raté. Place à la suivante !' };
  animalText.fr = { ...animalText.en, title: 'Choisissez votre animal', intro: 'Prenez un animal libre. Il sera à vous pour cette partie.', untilStart: 'Vous pouvez choisir jusqu’au début de la partie.', automatic: 'Si le temps s’écoule, on vous garde un animal libre automatiquement.', time: 'Temps pour choisir', assigning: 'On enregistre votre animal…', pending: 'Choix de l’animal', more: 'Voir plus d’animaux', available: 'libres', choose: 'Choisir', taken: 'Cet animal vient d’être pris, ou le temps est écoulé. Choisissez-en un autre s’il reste du temps.', checking: 'Vérification de votre choix… gardez cette page ouverte.', retry: 'Votre animal n’est pas encore enregistré. Choisissez un animal libre pour réessayer.', empty: 'Mise à jour des animaux libres…', questionTime: 'Temps restant', podium: 'Une place sur le podium. Bravo !', thanks: 'Merci d’avoir participé à la fête !' };
  festivalText.fr = { ...festivalText.en, inRow: 'd’affilée', candles: 'bougies allumées', title: 'Huit réponses lumineuses !', bonus: 'Bonus Menorah +800', explain: 'Chaque bonne réponse allume une bougie. Huit d’affilée rapportent 800 points de plus, une fois par série. Après une erreur, une nouvelle série de huit peut le regagner.', incorrect: 'Mauvaise réponse' };
  costumeText.fr = { ...costumeText.en, greek: 'Soldats grecs', chashmonai: 'Hasmonéens', hint: 'Choisissez un camp. Touchez-le encore pour voir les deux.' };
  resultText.fr = { ...resultText.en, correct: 'Oui ! On allume !', wrong: 'Oups ! On repart à zéro.', growing: 'Encore une bonne réponse, encore une bougie.', full: 'Les huit bougies brillent. Continuez !', restart: 'Plus de bougies. Votre prochaine bonne réponse lance une nouvelle série.', correctPlain: 'Oui ! Bonne réponse !', streak: 'Continuez la série pour des points bonus.', reset: 'Série remise à zéro. Votre prochaine bonne réponse en lance une nouvelle.' };
  const characterCache = new Map();
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* Memory session still works. */ } },
    remove(key) { try { localStorage.removeItem(key); } catch { /* Memory session still works. */ } }
  };
  // Until the player picks a language, the game's first language is used.
  let picked = ['he', 'en', 'yi', 'fr'].includes(storage.get(LANGUAGE_KEY)), language = picked ? storage.get(LANGUAGE_KEY) : window.KPLang?.primary ?? 'he';
  let gameLanguages = ['he', 'en'];
  function useGameLanguages(list) {
    if (!Array.isArray(list) || list.length < 1 || list.length > 2) return;
    gameLanguages = list;
    if (!picked && language !== list[0]) { language = list[0]; renderKey = ''; }
  }
  const LANGUAGE_ORDER = ['he', 'yi', 'en', 'fr'];
  // English and French are the left-to-right, Latin-script languages.
  const latin = () => language === 'en' || language === 'fr';
  const latinKey = () => language === 'fr' ? 'fr' : 'en', hebrewKey = () => language === 'yi' ? 'yi' : 'he';
  let saved = {};
  try { saved = JSON.parse(storage.get(SESSION_KEY) || '{}') || {}; } catch { /* Ignore corrupt local storage. */ }
  let token = typeof saved.token === 'string' ? saved.token : '';
  let nickname = typeof saved.name === 'string' ? saved.name : '';
  let state = null, connected = false, joining = false, polling = false;
  let errorKey = '', serverDetail = '', clockOffset = 0, lastSuccess = 0, locked = null, epoch = 0;
  let renderKey = '', answerPending = false;
  let animalClaim = null, animalError = '', animalLimit = 12, animalGroup = null, animalDeadlinePolled = '';
  let renderedPicker = null;
  let resultPopCache = null;
  const t = key => ui[language][key] || key;
  const number = value => Number.isFinite(Number(value)) ? Number(value).toLocaleString(language === 'en' ? 'en-US' : language === 'fr' ? 'fr-FR' : 'he-IL') : '0';
  const roundKey = value => value?.question ? `${value.gameId}:${value.question.id}:${value.questionIndex}` : '';
  const serverTime = () => Date.now() + clockOffset;
  const remaining = () => Math.max(0, Math.ceil((Number(state?.endsAt) - serverTime()) / 1000)) || 0;
  // Every answer that counts as right (a question can have more than one).
  const rightAnswers = () => (Array.isArray(state?.correctIndexes) && state.correctIndexes.length ? state.correctIndexes : [state?.correctIndex]).filter(i => Number.isInteger(i) && i >= 0 && i < 4);
  const isRight = index => rightAnswers().includes(index);
  const revealed = () => ['reveal', 'leaderboard', 'finished'].includes(state?.phase) && rightAnswers().length > 0;
  const validAvatar = value => Number.isInteger(value) && value >= 0 && value < 200 ? value : null;
  const animalPending = value => Boolean(value?.self && (value.self.animalPending || validAvatar(value.self.avatar) === null));
  const choiceUntilStart = () => state?.phase === 'lobby';
  const animalRemaining = () => choiceUntilStart() ? Infinity : Math.max(0, Math.ceil((Number(state?.self.animalChoiceEndsAt) - serverTime()) / 1000)) || 0;
  const a = key => animalText[language][key];
  function availableAnimals() {
    return [...new Set((Array.isArray(state?.animalChoices?.available) ? state.animalChoices.available : []).filter(id => validAvatar(id) !== null))].sort((left, right) => left - right);
  }
  function animalDescription(id, lang = language) {
    const avatar = validAvatar(id);
    if (typeof window.PartyCharacters?.describe === 'function') return window.PartyCharacters.describe(avatar, lang);
    return { id: avatar, code: avatar === null ? null : avatar + 1, species: avatar === null ? null : lang === 'en' || lang === 'fr' ? 'Animal' : 'חיה', label: avatar === null ? animalText[lang].pending : `${lang === 'en' || lang === 'fr' ? 'Animal' : 'חיה'} ${avatar + 1}` };
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }
  function bilingual(english, hebrew, className = '') {
    const box = element('div', `bilingual ${className}`);
    const parts = [[hebrewScript(), 'rtl', hebrew], [latinScript(), 'ltr', english]].filter(([, , text]) => typeof text === 'string' && text.trim());
    if (latin()) parts.reverse();
    for (const [lang, direction, text] of parts.length ? parts : [['he', 'rtl', '—']]) {
      const span = element('span', '', text);
      span.lang = lang; span.dir = direction; box.append(span);
    }
    return box;
  }
  // Quiz content: Yiddish players see the Yiddish text in the Hebrew-script line when the quiz has it.
  const hebrewScript = () => language === 'yi' || language === 'he' ? language : gameLanguages.includes('yi') ? 'yi' : 'he';
  const latinScript = () => language === 'fr' || language === 'en' ? language : gameLanguages.includes('fr') ? 'fr' : 'en';
  function hebrewSide(hebrew, yiddish) { return (hebrewScript() === 'yi' && yiddish) || hebrew || yiddish || ''; }
  // French players see the French text in the Latin-script line when the quiz has it.
  function latinSide(english, french) { return (latinScript() === 'fr' && french) || english || french || ''; }
  // Quiz content in the game's languages (one or two). The player's own language goes
  // first when the game has it, or when the quiz has a translation in it.
  function quizBox(f, className = '') {
    const pick = l => String((l === 'he' ? f.he || f.yi : l === 'yi' ? f.yi || f.he : l === 'fr' ? f.fr || f.en : f.en || f.fr) ?? '').trim();
    const own = gameLanguages.includes(language) || String(f[language] ?? '').trim() ? [language] : [];
    const out = [];
    for (const l of [...own, ...gameLanguages]) { const text = pick(l); if (text && !out.some(x => x.text === text) && out.length < 2) out.push({ l, text }); }
    if (!out.length) { const text = pick('he') || pick('en'); if (text) out.push({ l: pick('he') ? 'he' : 'en', text }); }
    const box = element('div', `bilingual ${className}`);
    for (const { l, text } of out.length ? out : [{ l: 'he', text: '—' }]) { const span = element('span', '', text); span.lang = l; span.dir = l === 'he' || l === 'yi' ? 'rtl' : 'ltr'; box.append(span); }
    return box;
  }
  // Interface labels show only the chosen language; quiz content shows both.
  function local(english, hebrew, className = '') { return !latin() ? bilingual('', hebrew || english, className) : bilingual(english || hebrew, '', className); }
  function button(text, className, action) {
    const node = element('button', className, text); node.type = 'button';
    node.addEventListener('click', action); return node;
  }
  function notice() {
    if (!errorKey) return null;
    const node = element('div', 'notice'); node.setAttribute('role', 'alert');
    node.append(element('p', '', t(errorKey)));
    // Untrusted server text is always a text node, and never contains auth data from this client.
    if (serverDetail && latin()) node.append(element('p', '', serverDetail));
    if (token) node.append(button(t('retry'), '', () => poll()));
    return node;
  }
  function persist() { storage.set(SESSION_KEY, JSON.stringify({ token, name: nickname })); }
  function expire() {
    token = ''; state = null; locked = null; epoch++; connected = false; answerPending = false;
    characterCache.clear();
    festivalCache = null;
    resultPopCache = null;
    animalClaim = null; animalError = ''; animalLimit = 12; animalGroup = null; animalDeadlinePolled = '';
    storage.remove(SESSION_KEY); errorKey = 'expired'; serverDetail = ''; render(true);
  }
  async function request(path, options = {}, auth = token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(path, { ...options, signal: controller.signal, cache: 'no-store', credentials: 'same-origin', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(auth ? { Authorization: `Bearer ${auth}` } : {}) } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { const error = new Error(typeof data.error === 'string' ? data.error : ''); error.status = response.status; throw error; }
      return data;
    } finally { clearTimeout(timeout); }
  }
  async function join(event) {
    event.preventDefault(); if (joining) return;
    const nameInput = document.getElementById('player-name');
    nickname = nameInput.value.trim();
    if (!nickname || nickname.length > 40) { errorKey = 'nameRequired'; serverDetail = ''; render(true); document.getElementById('player-name')?.focus(); return; }
    joining = true; errorKey = ''; serverDetail = ''; render(true);
    const attempt = ++epoch;
    try {
      const data = await request('/api/web/join', { method: 'POST', body: JSON.stringify({ name: nickname }) }, '');
      if (attempt !== epoch) return;
      if (typeof data.token !== 'string' || !data.token) throw new Error();
      token = data.token; persist(); joining = false; render(true); await poll();
    } catch (error) {
      if (attempt !== epoch) return;
      joining = false; errorKey = !error.status ? 'network' : error.status === 403 ? 'forbidden' : error.status === 409 && /game is full/i.test(error.message) ? 'full' : error.status === 409 || error.status === 404 ? 'noGame' : error.status === 429 ? 'rate' : 'joinFailed';
      serverDetail = error.status && error.status < 500 ? error.message.slice(0, 250) : ''; render(true);
    }
  }
  async function poll() {
    if (!token || polling) return;
    polling = true; const attempt = epoch, auth = token, started = Date.now();
    try {
      const next = await request('/api/web/state', {}, auth);
      if (attempt !== epoch || token !== auth) return;
      if (!next.self || !next.gameId || typeof next.phase !== 'string') throw new Error();
      if (Number.isFinite(Number(next.serverNow))) clockOffset = Number(next.serverNow) - (started + Date.now()) / 2;
      const nextKey = roundKey(next);
      if (state && state.gameId !== next.gameId) { animalClaim = null; animalError = ''; animalLimit = 12; animalGroup = null; animalDeadlinePolled = ''; characterCache.clear(); festivalCache = null; resultPopCache = null; }
      if (state?.phase !== 'lobby' && next.phase === 'lobby') { animalGroup = null; animalLimit = 12; }
      if (!animalPending(next)) { animalClaim = null; animalError = ''; }
      else if (animalClaim?.status === 'checking' && started >= animalClaim.checkAt) { animalClaim = null; if (animalError === 'checking') animalError = 'retry'; }
      if (locked && locked.key !== nextKey) { locked = null; answerPending = false; }
      state = next; useGameLanguages(next?.quiz?.languages); connected = true; lastSuccess = Date.now();
      window.PartyCharacters?.setup?.({ theme: next?.animalChoices?.theme, count: next?.animalChoices?.count });
      if (next.self.answered && nextKey && Number.isInteger(next.self.answer)) locked = { key: nextKey, answer: next.self.answer, confirmed: true };
      if (!locked || locked.confirmed || state.phase !== 'question') { errorKey = ''; serverDetail = ''; }
      render();
    } catch (error) {
      if (attempt !== epoch || token !== auth) return;
      if (error.status === 401 || error.status === 410) { expire(); return; }
      connected = false; errorKey = error.status === 429 ? 'rate' : 'network'; serverDetail = ''; render();
    } finally { polling = false; }
  }
  async function answer(index) {
    if (!canAnswer()) return;
    const currentKey = roundKey(state), gameId = state.gameId, questionId = state.question.id;
    const attempt = epoch;
    locked = { key: currentKey, answer: index, confirmed: false }; answerPending = true; errorKey = ''; render(true);
    try {
      await request('/api/web/answer', { method: 'POST', body: JSON.stringify({ answer: index, questionId, gameId }) });
      if (attempt !== epoch || locked?.key !== currentKey) return;
      locked.confirmed = true;
    } catch (error) {
      if (attempt !== epoch || locked?.key !== currentKey) return;
      if (error.status === 401 || error.status === 410) { expire(); return; }
      errorKey = error.status === 409 ? 'answerClosed' : 'answerFailed'; serverDetail = '';
      if (!error.status) connected = false;
    } finally {
      if (attempt === epoch && locked?.key === currentKey) { answerPending = false; render(true); poll(); }
    }
  }
  function canAnswer() {
    return Boolean(token && connected && Date.now() - lastSuccess < 5000 && !animalPending(state) && state?.phase === 'question' && state.question && !state.self.answered && locked?.key !== roundKey(state) && remaining() > 0);
  }
  function canClaimAnimal(id) {
    return Boolean(token && connected && Date.now() - lastSuccess < 5000 && animalPending(state) && !animalClaim && ['lobby', 'question', 'reveal', 'leaderboard'].includes(state.phase) && animalRemaining() > 0 && validAvatar(id) !== null && availableAnimals().includes(id));
  }
  async function claimAnimal(id, expectedGame) {
    if (state?.gameId !== expectedGame || !canClaimAnimal(id)) return;
    const claim = { avatar: id, gameId: state.gameId, status: 'sending', checkAt: 0 };
    const attempt = epoch; animalClaim = claim; animalError = ''; render(true);
    try {
      await request('/api/web/animal', { method: 'POST', body: JSON.stringify({ avatar: id, gameId: claim.gameId }) });
      if (attempt !== epoch || animalClaim !== claim || state?.gameId !== claim.gameId) return;
      claim.status = 'checking'; claim.checkAt = Date.now();
    } catch (error) {
      if (attempt !== epoch || animalClaim !== claim || state?.gameId !== claim.gameId) return;
      if (error.status === 401 || error.status === 410) { expire(); return; }
      if (error.status === 409) { animalClaim = null; animalError = 'taken'; }
      else { claim.status = 'checking'; claim.checkAt = Date.now(); animalError = 'checking'; if (!error.status) connected = false; }
    } finally {
      if (attempt === epoch && state?.gameId === claim.gameId) { render(true); poll(); }
    }
  }
  function joinScreen() {
    const card = element('section', 'card join-card');
    const art = partyArt();
    card.append(art, element('p', 'eyebrow', t('welcome')), element('h1', '', t('joinTitle')), element('p', 'intro', t('joinIntro')));
    const form = element('form', 'join-form'); form.addEventListener('submit', join);
    const nameField = element('label', 'field', t('name')); nameField.htmlFor = 'player-name';
    const nameInput = element('input'); nameInput.id = 'player-name'; nameInput.name = 'name'; nameInput.type = 'text'; nameInput.maxLength = 40; nameInput.required = true; nameInput.autocomplete = 'nickname'; nameInput.dir = 'auto'; nameInput.placeholder = t('namePlaceholder'); nameInput.value = nickname; nameInput.disabled = joining;
    nameField.append(nameInput);
    const submit = element('button', 'primary', t(joining ? 'joining' : 'join')); submit.type = 'submit'; submit.disabled = joining;
    submit.dataset.track = 'join_game'; submit.dataset.trackLabel = 'player'; // site statistics (public/stats.js)
    form.append(nameField, submit); card.append(form, element('p', 'fine-print', t('privacy'))); root.append(card);
  }
  function connection() {
    const node = element('div', `connection ${connected ? '' : 'offline'}`); node.setAttribute('role', 'status');
    node.append(element('span', 'connection-dot'), element('span', '', t(connected ? 'online' : 'offline'))); return node;
  }
  function scoreStrip() {
    if (animalPending(state)) {
      const pending = element('div', 'pending-player');
      const copy = element('div', 'pending-copy');
      copy.append(element('bdi', 'pending-name', state.self.name), element('span', '', a('pending')));
      pending.append(character(state.self, 'self-score', 'self-character pending-character'), copy); return pending;
    }
    const strip = element('div', 'score-strip');
    const identity = element('div', 'identity-group');
    const copy = element('div', 'identity-copy');
    copy.append(element('bdi', 'identity', state.self.name), element('span', 'assigned-animal', animalPending(state) ? a('pending') : animalDescription(state.self.avatar).label));
    identity.append(character(state.self, 'self-score', 'self-character'), copy);
    strip.append(identity);
    const scores = element('div', 'scores');
    for (const [key, value] of [['score', state.self.score], ['streak', state.self.streak]]) {
      const box = element('div'); box.append(element('strong', '', number(value)), element('span', '', t(key))); scores.append(box);
    }
    strip.append(scores);
    if (confirmedResult() || earnedFestivalBonus(state.self)) return strip;
    const lights = element('div', 'streak-lights');
    lights.append(menorahIndicator(state.self.streak, 'self-menorah', 'streak-menorah'));
    const caption = element('div', 'streak-light-copy');
    caption.append(element('strong', '', streakCaption(state.self.streak)));
    lights.append(caption); strip.append(lights); return strip;
  }
  let festivalCache = null;
  function animalsTheme() { return state?.animalChoices?.theme === 'animals'; }
  function streakCaption(streak) { return animalsTheme() ? `${number(Number.isInteger(streak) ? Math.max(0, streak) : 0)} ${festivalText[language].inRow}` : `${number(litCandles(streak))}/8 ${festivalText[language].candles}`; }
  function litCandles(streak) { return Number.isInteger(streak) ? Math.max(0, Math.min(8, streak)) : 0; }
  function menorahIndicator(streak, slot, className) {
    const candles = animalsTheme() ? (Number.isInteger(streak) ? Math.max(0, Math.min(999, streak)) : 0) : litCandles(streak);
    let cached = characterCache.get(slot);
    if (!cached) { cached = { node: element('span'), signature: '' }; characterCache.set(slot, cached); }
    cached.node.className = `${className}${slot === 'self-menorah' && ownMoment(state.self) === 'first' ? ' player-first-light' : ''}`;
    cached.node.setAttribute('role', 'img'); cached.node.setAttribute('aria-label', streakCaption(candles));
    if (cached.signature !== String(candles)) {
      cached.startedAt = Date.now();
      if (typeof window.PartyCharacters?.menorah === 'function') cached.node.innerHTML = window.PartyCharacters.menorah(candles);
      else cached.node.textContent = `${candles}/8`;
      cached.signature = String(candles);
    }
    cached.node.style.setProperty('--character-delay', `${-Math.min(20, (Date.now() - cached.startedAt) / 1000)}s`);
    return cached.node;
  }
  function earnedFestivalBonus(person) {
    if (!revealed() || person?.festivalBonus !== 800 || person?.streak !== 8) return false;
    return person !== state.self || Boolean(state.self.answered && isRight(state.self.answer));
  }
  function festivalBanner() {
    if (!earnedFestivalBonus(state.self)) return null;
    const key = `${state.gameId}:${state.questionIndex}:${state.self.id}`;
    if (!festivalCache || festivalCache.key !== key) festivalCache = { key, node: element('section', 'festival-banner'), startedAt: Date.now(), language: '' };
    const banner = festivalCache.node; banner.className = `festival-banner${state.phase === 'reveal' ? ' result-bonus' : ''}`; banner.setAttribute('role', state.phase === 'reveal' ? 'group' : 'status');
    banner.style.setProperty('--character-delay', `${-Math.min(20, (Date.now() - festivalCache.startedAt) / 1000)}s`);
    if (festivalCache.language !== language || festivalCache.phase !== state.phase) {
      banner.replaceChildren(local(festivalText[latinKey()].title, festivalText[hebrewKey()].title, 'festival-title'), local(festivalText[latinKey()].bonus, festivalText[hebrewKey()].bonus, 'festival-bonus'));
      if (state.phase !== 'reveal') banner.append(menorahIndicator(8, 'festival-menorah', 'festival-menorah'));
      if (state.phase === 'reveal') banner.append(festivalScene());
      festivalCache.language = language;
      festivalCache.phase = state.phase;
    }
    if (state.phase === 'reveal' && festivalCache.scene) festivalScene();
    return banner;
  }
  function confirmedResult() {
    return state?.phase === 'reveal' && revealed() && state.self.answered && Number.isInteger(state.self.answer) && state.self.answer >= 0 && state.self.answer < 4;
  }
  function resultPop() {
    if (!confirmedResult()) return null;
    const correct = isRight(state.self.answer);
    const count = correct ? (animalsTheme() ? Math.max(0, state.self.streak || 0) : litCandles(state.self.streak)) : 0;
    const key = `${state.gameId}:${state.questionIndex}:${state.self.id}:${state.self.answer}:${rightAnswers().join(',')}:${state.self.streak}:${state.self.festivalBonus}`;
    if (!resultPopCache || resultPopCache.key !== key) resultPopCache = { key, node: element('section'), startedAt: Date.now(), language: '' };
    const cached = resultPopCache, pop = cached.node;
    const elapsed = `${-Math.min(20, (Date.now() - cached.startedAt) / 1000)}s`;
    pop.className = `result-pop ${correct ? 'pop-correct' : 'pop-wrong'}${correct && state.self.streak > 8 ? ' pop-full' : ''}`;
    pop.dataset.lights = String(count); pop.setAttribute('role', 'status'); pop.setAttribute('aria-live', 'polite');
    pop.style.setProperty('--character-delay', elapsed);
    const bonus = earnedFestivalBonus(state.self) ? festivalBanner() : null;
    if (cached.language !== language) {
      const title = correct ? (animalsTheme() ? 'correctPlain' : 'correct') : 'wrong';
      pop.replaceChildren(local(resultText[latinKey()][title], resultText[hebrewKey()][title], 'result-pop-title'));
      if (bonus) pop.append(bonus);
      else {
        const visual = element('div', 'result-pop-visual'); visual.dir = 'ltr';
        const lights = menorahIndicator(count, `result-pop-${key}`, 'result-pop-menorah');
        const actor = character(state.self, 'self-result', 'result-character result-pop-character');
        visual.append(lights, actor); cached.menorah = lights; cached.actor = actor;
        if (!correct) {
          const smoke = element('span', 'result-smoke'); smoke.setAttribute('aria-hidden', 'true');
          smoke.innerHTML = '<svg viewBox="0 0 110 80" focusable="false"><path d="M29 72q-19-13 1-29t1-30M55 72q20-13 0-29t1-30M81 72q-18-13 0-29t0-30" fill="none" stroke="#8da9cc" stroke-width="4" stroke-linecap="round"/></svg>';
          visual.append(smoke);
        }
        pop.append(visual);
      }
      const message = animalsTheme() ? (correct ? 'streak' : 'reset') : correct ? state.self.streak >= 8 ? 'full' : 'growing' : 'restart';
      pop.append(element('p', 'result-pop-count', streakCaption(correct ? state.self.streak : 0)), element('p', 'result-pop-copy', resultText[language][message]));
      cached.language = language;
    }
    if (cached.actor && !bonus) cached.actor = character(state.self, 'self-result', 'result-character result-pop-character');
    cached.menorah?.style.setProperty('--character-delay', elapsed);
    cached.actor?.style.setProperty('--character-delay', elapsed);
    return pop;
  }
  function festivalScene() {
    if (festivalCache.scene) { festivalCache.actor.style.setProperty('--character-delay', `${-Math.min(20, (Date.now() - festivalCache.startedAt) / 1000)}s`); return festivalCache.scene; }
    const scene = element('div', `player-oil-scene motion-variant-${motionVariant(state.self.avatar)}`); scene.setAttribute('aria-hidden', 'true');
    scene.dir = 'ltr';
    const jug = element('span', 'player-oil-jug');
    jug.innerHTML = '<svg viewBox="0 0 80 90" focusable="false"><path d="M29 12h23v18l9 13q9 16 1 31-18 13-40 0-8-17 1-31l6-13Z" fill="#fff" stroke="#164bcc" stroke-width="4" stroke-linejoin="round"/><path d="M52 29q27-8 22 15-2 12-13 14" fill="none" stroke="#164bcc" stroke-width="6"/><path d="M25 13h32M24 49q20 9 39 0" fill="none" stroke="#164bcc" stroke-width="4" stroke-linecap="round"/><path d="M30 62q10-13 20-2-8 11-20 2Z" fill="#bed8f3" stroke="#164bcc" stroke-width="2"/><path d="m34 65 13-8" stroke="#164bcc" stroke-width="2"/></svg>';
    const stream = element('span', 'player-oil-stream'); stream.innerHTML = '<svg viewBox="0 0 240 130" focusable="false"><path d="M62 17q42-4 44 49" fill="none" stroke="#e7c46e" stroke-width="3" stroke-linecap="round"/></svg>';
    const lights = element('span', 'player-oil-menorah'); lights.innerHTML = window.PartyCharacters?.menorah?.(8) || '';
    const actor = character(state.self, `self-oil-${festivalCache.key}`, 'player-eight-actor');
    scene.append(jug, stream, lights, actor); festivalCache.scene = scene; festivalCache.actor = actor; return scene;
  }
  function ownMoment(person) {
    if (person !== state?.self || state.phase !== 'reveal' || !revealed() || !person.answered || !Number.isInteger(person.answer)) return '';
    if (!isRight(person.answer)) return person.streak === 0 && person.reaction === 'idle' ? 'wrong' : '';
    if (person.streak === 1) return 'first';
    if (person.streak === 3) return 'three';
    if (person.streak === 5) return 'five';
    return earnedFestivalBonus(person) ? 'eight' : '';
  }
  function motionVariant(avatar) {
    const seed = `${state?.gameId}:${state?.questionIndex}:${validAvatar(avatar)}`;
    let value = 0; for (const letter of seed) value = (value * 31 + letter.charCodeAt(0)) >>> 0;
    return value % 3;
  }
  function characterMood(person) {
    if (state?.phase === 'finished') return finalWinner(person) ? 'happy' : 'idle';
    return revealed() && ['fast', 'happy', 'sad', 'wrong'].includes(person?.reaction) ? person.reaction : 'idle';
  }
  function finalWinner(person) {
    const avatar = validAvatar(person?.avatar);
    return state?.phase === 'finished' && avatar !== null && (state.leaderboard || []).slice(0, 3).some(row => row.avatar === avatar);
  }
  function reactionCaption(person) {
    if (state?.phase === 'finished') return a(finalWinner(person) ? 'podium' : 'thanks');
    const reaction = characterMood(person);
    return reaction === 'idle' ? '' : characterLabels[language][reaction];
  }
  function character(person, slot, className) {
    const avatar = person?.animalPending ? null : validAvatar(person?.avatar);
    const reaction = characterMood(person);
    const moment = ownMoment(person);
    const streak = Number.isInteger(person?.streak) ? Math.max(0, Math.min(999, person.streak)) : 0;
    const signature = `${avatar}:${reaction}:${streak}`;
    const eventKey = `${state.gameId}:${state.questionIndex}:${signature}:${moment}`;
    let cached = characterCache.get(slot);
    if (!cached) { cached = { node: element('span', 'player-character'), signature: '' }; characterCache.set(slot, cached); }
    if (cached.eventKey !== eventKey) { cached.eventKey = eventKey; cached.startedAt = Date.now(); }
    const node = cached.node;
    node.className = `player-character ${className} motion-variant-${motionVariant(avatar)}${moment ? ` player-moment-${moment}` : ''}`;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `${characterLabels[language][slot.startsWith('self-') ? 'self' : 'player']}: ${animalDescription(avatar).label}`);
    // A later locale/reconnect render resumes this finite reaction's elapsed time.
    node.style.setProperty('--character-delay', `${reaction === 'idle' && !moment ? 0 : -Math.min(20, (Date.now() - cached.startedAt) / 1000)}s`);
    if (signature !== cached.signature) {
      // Only this trusted local renderer creates markup. Names and quiz text never enter it.
      if (typeof window.PartyCharacters?.html === 'function') node.innerHTML = window.PartyCharacters.html(avatar, reaction, streak);
      else node.textContent = '✳';
      cached.signature = signature;
    }
    return node;
  }
  function animalPicker() {
    const card = element('section', 'card animal-picker');
    card.append(local(animalText[latinKey()].title, animalText[hebrewKey()].title, 'animal-picker-title'), element('p', 'intro', a('intro')));
    if (choiceUntilStart()) card.append(element('p', 'animal-help', a('untilStart')));
    else {
      const timer = element('div', 'animal-timer');
      timer.append(element('span', '', a('time')));
      const seconds = element('strong', '', animalRemaining()); seconds.id = 'animal-seconds'; timer.append(seconds); card.append(timer);
      card.append(element('p', 'animal-help', a('automatic')));
    }
    if (state.phase === 'question') { const roundTimer = element('p', 'animal-question-clock', `${a('questionTime')}: `); const time = element('strong', '', remaining()); time.id = 'animal-question-seconds'; roundTimer.append(time); card.append(roundTimer); }
    const status = element('p', 'animal-status'); status.id = 'animal-status'; status.setAttribute('role', 'status'); card.append(status);
    if (animalError) { const error = element('p', 'notice', a(animalError)); error.setAttribute('role', 'alert'); card.append(error); }
    const available = availableAnimals();
    const groups = { greek: [], chashmonai: [] };
    available.forEach(id => { const group = animalDescription(id).costume; if (groups[group]) groups[group].push(id); });
    // Outside Hanukkah the characters are plain animals: no teams to filter by.
    const teams = state.animalChoices?.theme !== 'animals';
    if (!teams) animalGroup = null;
    const filters = element('div', 'costume-filters'); filters.setAttribute('role', 'group');
    for (const group of teams ? ['greek', 'chashmonai'] : []) {
      const filter = button('', `costume-filter ${animalGroup === group ? 'active' : ''}`, () => { animalGroup = animalGroup === group ? null : group; animalLimit = 12; render(true); });
      filter.id = `animal-group-${group}`; filter.dataset.costume = group; filter.setAttribute('aria-pressed', String(animalGroup === group));
      filter.append(local(costumeText[latinKey()][group], costumeText[hebrewKey()][group]), element('strong', 'costume-count', number(groups[group].length))); filters.append(filter);
    }
    if (teams) card.append(filters, element('p', 'costume-hint', costumeText[language].hint));
    let shown = animalGroup ? groups[animalGroup].slice(0, animalLimit) : groups.greek.slice(0, Math.min(6, animalLimit / 2)).concat(groups.chashmonai.slice(0, Math.min(6, animalLimit / 2)));
    if (!animalGroup) { const target = Math.min(animalLimit, available.length); shown = shown.concat(available.filter(id => !shown.includes(id)).slice(0, target - shown.length)).sort((left, right) => left - right); }
    const grid = element('div', 'animal-grid'); grid.id = 'animal-grid'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', a('title'));
    let previousGroup = '';
    shown.forEach(id => {
      const group = animalDescription(id).costume;
      if (group && group !== previousGroup) { grid.append(local(costumeText[latinKey()][group], costumeText[hebrewKey()][group], 'animal-group-title')); previousGroup = group; }
      const gameId = state.gameId;
      const tile = button('', 'animal-option', () => claimAnimal(id, gameId)); tile.id = `animal-${id}`; tile.dataset.animal = String(id); tile.disabled = !canClaimAnimal(id);
      tile.setAttribute('aria-label', `${a('choose')} ${animalDescription(id).label}`);
      const preview = element('span', 'animal-preview'); preview.setAttribute('aria-hidden', 'true');
      if (typeof window.PartyCharacters?.html === 'function') preview.innerHTML = window.PartyCharacters.html(id, 'idle', 0);
      else preview.textContent = '?';
      const english = animalDescription(id, language === 'fr' ? 'fr' : 'en'), hebrew = animalDescription(id, 'he');
      tile.append(preview, element('strong', 'animal-code', id + 1), bilingual(english.species, hebrew.species, 'animal-species'));
      if (english.costumeLabel && hebrew.costumeLabel) tile.append(local(english.costumeLabel, hebrew.costumeLabel, 'animal-costume'));
      grid.append(tile);
    });
    if (!shown.length) grid.append(element('p', 'empty', a('empty')));
    card.append(grid);
    const groupCount = animalGroup ? groups[animalGroup].length : available.length;
    if (groupCount > shown.length) card.append(button(`${a('more')} · ${number(groupCount)} ${a('available')}`, 'secondary animal-more', () => { animalLimit = 150; render(true); }));
    root.append(card);
  }
  function partyArt(finished = false) {
    const art = element('div', `hero-art party-art ${finished ? 'celebration' : ''}`); art.setAttribute('aria-hidden', 'true');
    for (const [index, avatar] of [3, 13].entries()) {
      const mascot = element('span', `party-mascot party-mascot-${index + 1}`);
      if (typeof window.PartyCharacters?.html === 'function') mascot.innerHTML = window.PartyCharacters.html(avatar, finished ? 'happy' : 'idle', 0);
      art.append(mascot);
    }
    if (window.PartyCharacters?.theme === 'hanukkah') art.append(element('span', 'hero-star holiday-dreidel', 'נ'));
    return art;
  }
  function waitingScreen(finished = false, leaderboard = false) {
    const card = element('section', 'card waiting');
    const art = partyArt(finished);
    card.append(art, element('p', 'eyebrow', t(finished ? 'ready' : leaderboard ? 'scoresTitle' : 'preview')), element('h1', '', t(finished ? 'finished' : leaderboard ? 'scoresTitle' : 'waitingTitle')), element('p', 'intro', t(finished ? 'finishedIntro' : leaderboard ? 'next' : 'waitingIntro')));
    if (state.quiz) card.append(quizBox({ en: state.quiz.title, he: state.quiz.titleHe, yi: state.quiz.titleYi, fr: state.quiz.titleFr }));
    if (!finished && !leaderboard) card.append(element('p', 'pill', `${number(state.playerCount)} ${t('people')}`));
    if (finished || leaderboard) card.append(leaderboardList()); root.append(card);
  }
  function leaderboardList() {
    const section = element('section', 'leaderboard'); section.append(element('h2', '', t('scoresTitle')));
    const rows = Array.isArray(state.leaderboard) ? state.leaderboard : [];
    if (!rows.length) section.append(element('p', 'empty', t('empty')));
    rows.slice(0, 50).forEach((row, index) => {
      const line = element('div', 'leader-row');
      const rank = element('span', `rank ${index < 3 ? `medal medal-${index + 1}` : ''}`, number(index + 1)); rank.setAttribute('aria-label', `${t('rank')} ${number(index + 1)}`);
      const person = element('div', 'leader-person'); person.append(element('bdi', 'leader-name', row.name));
      const caption = reactionCaption(row);
      if (caption) person.append(element('span', 'character-caption', caption));
      if (earnedFestivalBonus(row)) person.append(element('span', 'leader-festival-bonus', festivalText[language].bonus));
      line.append(rank, character(row, `leader-${index}-${row.avatar}-${row.name}`, 'leader-character'), person, element('span', 'leader-points', number(row.score))); section.append(line);
    });
    return section;
  }
  function safeImage(question) {
    if (typeof question.image !== 'string' || !question.image.startsWith('/play-image/')) return '';
    try {
      const url = new URL(question.image, location.origin);
      if (url.origin !== location.origin || !/^\/play-image\/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|gif)$/i.test(url.pathname) || url.searchParams.get('game') !== state.gameId || url.searchParams.get('q') !== question.id || url.searchParams.has('token')) return '';
      return url.pathname + url.search;
    } catch { return ''; }
  }
  function questionScreen() {
    const question = state.question;
    const card = element('section', 'card');
    const head = element('div', 'question-head');
    head.append(element('p', 'eyebrow', `${t('question')} ${number(state.questionNumber || state.questionIndex + 1)} / ${number(state.questionCount)}`));
    if (state.phase === 'question') {
      const timer = element('div', 'timer'); timer.id = 'timer'; timer.setAttribute('aria-label', t('seconds'));
      const seconds = element('strong', '', remaining()); seconds.id = 'seconds'; timer.append(seconds, element('span', '', t('seconds'))); head.append(timer);
    } else head.append(element('span', 'live-pill', t('correctAnswer')));
    card.append(head);
    if (state.phase !== 'question') {
      const pop = resultPop();
      if (pop) card.append(pop);
      else {
      const result = element('div', 'result'); result.setAttribute('role', 'status');
      const outcome = !revealed() ? 'resultPending' : !state.self.answered ? 'noAnswer' : isRight(state.self.answer) ? 'correct' : 'incorrect';
      const copy = element('div'); copy.append(element('strong', '', t(outcome)), element('p', '', t('next')));
      const caption = reactionCaption(state.self);
      if (caption) copy.append(element('p', 'character-caption', caption));
      result.append(character(state.self, 'self-result', 'result-character'), copy); card.append(result);
      }
    }
    card.append(quizBox({ en: question.text, he: question.textHe, yi: question.textYi, fr: question.textFr }, 'question-copy'));
    const imagePath = safeImage(question);
    if (imagePath) {
      const frame = element('div', 'image-frame'); const image = element('img'); image.id = 'question-image'; image.src = imagePath; image.alt = t('image'); image.referrerPolicy = 'no-referrer'; frame.append(image); card.append(frame);
    }
    const choices = element('div', 'answers'); choices.setAttribute('role', 'group'); choices.setAttribute('aria-label', t('choose'));
    const ownAnswer = state.self.answered ? state.self.answer : state.phase === 'question' && locked?.key === roundKey(state) ? locked.answer : null;
    const answerCount = Math.max(1, Math.min(4, question.answers?.length || 4));
    for (let index = 0; index < answerCount; index++) {
      let className = 'answer';
      if (ownAnswer === index) className += ' selected'; else if (ownAnswer !== null) className += ' dimmed';
      if (revealed() && isRight(index)) className += ' correct';
      else if (revealed() && index === ownAnswer) className += ' wrong';
      const choice = button('', className, () => answer(index)); choice.dataset.answer = String(index); choice.disabled = !canAnswer(); choice.setAttribute('aria-pressed', String(ownAnswer === index));
      choice.append(element('span', 'answer-key', index + 1), quizBox({ en: question.answers?.[index], he: question.answersHe?.[index], yi: question.answersYi?.[index], fr: question.answersFr?.[index] }));
      if (revealed() && isRight(index)) { const mark = element('span', 'answer-result', '✓'); mark.setAttribute('aria-label', t('correctAnswer')); choice.append(mark); }
      else if (ownAnswer === index) { const wrong = revealed() && !isRight(ownAnswer); const mark = element('span', 'answer-result', wrong ? '×' : '●'); mark.setAttribute('aria-label', `${t('yourAnswer')}${wrong ? ` · ${festivalText[language].incorrect}` : ''}`); choice.append(mark); }
      choices.append(choice);
    }
    card.append(choices);
    const hint = element('p', 'answer-hint'); hint.id = 'answer-hint'; hint.setAttribute('role', 'status'); card.append(hint);
    if (state.phase === 'question') { const track = element('div', 'progress'); const bar = element('span'); bar.id = 'time-progress'; track.append(bar); card.append(track); }
    root.append(card);
  }
  function render(force = false) {
    if (!token && !joining) {
      nickname = document.getElementById('player-name')?.value ?? nickname;
    }
    // Ignore clock and aggregate answer-count changes: neither changes this view, and
    // keeping its DOM intact lets a revealed character finish its short reaction.
    const displayState = state && { gameId: state.gameId, phase: state.phase, questionIndex: state.questionIndex, questionNumber: state.questionNumber, questionCount: state.questionCount, startedAt: state.startedAt, endsAt: state.endsAt, quiz: state.quiz, question: state.question, self: state.self, animalChoices: animalPending(state) ? state.animalChoices : undefined, leaderboard: ['leaderboard', 'finished'].includes(state.phase) ? state.leaderboard : undefined, playerCount: state.phase === 'lobby' ? state.playerCount : undefined, correctIndex: revealed() ? state.correctIndex : undefined, correctIndexes: revealed() ? rightAnswers() : undefined };
    const fingerprint = JSON.stringify([language, token ? true : false, joining, connected, errorKey, serverDetail, locked, answerPending, animalClaim, animalError, animalLimit, animalGroup, displayState]);
    if (!force && fingerprint === renderKey) { tick(); return; }
    const samePicker = animalPending(state) && renderedPicker?.gameId === state.gameId;
    const pickerScroll = samePicker && renderedPicker.group === animalGroup ? document.getElementById('animal-grid')?.scrollTop || 0 : 0;
    const active = document.activeElement;
    const pickerFocus = samePicker && active?.dataset && (active.dataset.animal !== undefined || active.dataset.costume !== undefined) ? active.id : '';
    renderedPicker = animalPending(state) ? { gameId: state.gameId, group: animalGroup } : null;
    renderKey = fingerprint; root.replaceChildren(); root.setAttribute('aria-busy', String(joining || Boolean(token && !state)));
    document.documentElement.lang = language; document.documentElement.dir = latin() ? 'ltr' : 'rtl';
    const quizName = (latin() ? latinSide(state?.quiz?.title, state?.quiz?.titleFr) : hebrewSide(state?.quiz?.titleHe, state?.quiz?.titleYi)) || state?.quiz?.title || '';
    document.title = window.KK_CLOUD ? `${quizName || (latin() ? 'KavPop!' : 'קו פופ!')}` : !latin() ? 'Rosenthal Channukah · חנוכה של רוזנטל' : 'Rosenthal Channukah · Play along';
    languageButton.value = language;
    if (window.KK_CLOUD) { const brandName = document.querySelector('.brand-name'); if (brandName && !brandName.querySelector('.kp-logo')) { brandName.innerHTML = '<span class="kp-logo kp-small"><span class="kp-he" lang="he">קו <b>פופ<i>!</i></b></span><span class="kp-en" lang="en"><bdi>Kav<b>Pop<i>!</i></b></bdi></span></span>'; brandName.parentElement.setAttribute('aria-label', 'KavPop!'); } }
    document.getElementById('footer').textContent = window.KK_CLOUD ? (latin() ? 'KavPop!' : 'קו פופ!') : t('footer');
    const message = notice(); if (message) root.append(message);
    if (!token) { joinScreen(); return; }
    if (!state) { root.append(element('p', 'loading', t('connecting'))); return; }
    root.append(connection(), scoreStrip());
    const bonus = state.phase === 'reveal' ? null : festivalBanner(); if (bonus) root.append(bonus);
    if (animalPending(state)) animalPicker();
    else if (state.phase === 'finished') waitingScreen(true);
    else if (state.phase === 'leaderboard') waitingScreen(false, true);
    else if (['question', 'reveal'].includes(state.phase) && state.question) questionScreen();
    else waitingScreen();
    root.append(element('p', 'session-note', t('session'))); tick();
    const grid = document.getElementById('animal-grid');
    if (grid) {
      grid.scrollTop = pickerScroll;
      if (pickerFocus) {
        const stable = document.getElementById(pickerFocus);
        const target = stable && !stable.disabled ? stable : Array.from(grid.querySelectorAll('[data-animal]')).find(node => !node.disabled) || document.getElementById('animal-group-greek');
        target?.focus({ preventScroll: true });
      }
    }
  }
  function tick() {
    if (!state) return;
    if (animalPending(state)) {
      const seconds = document.getElementById('animal-seconds'); if (seconds) seconds.textContent = animalRemaining();
      const questionSeconds = document.getElementById('animal-question-seconds'); if (questionSeconds) questionSeconds.textContent = remaining();
      root.querySelectorAll('[data-animal]').forEach(tile => { tile.disabled = !canClaimAnimal(Number(tile.dataset.animal)); });
      const status = document.getElementById('animal-status'); if (status) status.textContent = animalClaim ? a('checking') : animalRemaining() === 0 ? a('assigning') : '';
      const deadlineKey = `${state.gameId}:${state.self.animalChoiceEndsAt}`;
      if (!choiceUntilStart() && animalRemaining() === 0 && !polling && animalDeadlinePolled !== deadlineKey) { animalDeadlinePolled = deadlineKey; poll(); }
    }
    const seconds = document.getElementById('seconds'); if (seconds) seconds.textContent = remaining();
    const timer = document.getElementById('timer'); if (timer) timer.className = `timer ${remaining() <= 5 ? 'urgent' : ''}`;
    const duration = Math.max(1, Number(state.endsAt) - Number(state.startedAt));
    const fraction = Math.max(0, Math.min(1, (Number(state.endsAt) - serverTime()) / duration)) || 0;
    const progress = document.getElementById('time-progress'); if (progress) progress.style.width = `${fraction * 100}%`;
    const image = document.getElementById('question-image');
    if (image && state.question) {
      const zoom = Math.max(1, Math.min(10, Number(state.question.zoom) || 1));
      const x = Math.max(0, Math.min(100, Number(state.question.focusX) || 0));
      const y = Math.max(0, Math.min(100, Number(state.question.focusY) || 0));
      image.style.transformOrigin = `${x}% ${y}%`; image.style.transform = `scale(${state.phase === 'question' ? 1 + (zoom - 1) * fraction : 1})`;
    }
    root.querySelectorAll('[data-answer]').forEach(choice => { choice.disabled = !canAnswer(); });
    const hint = document.getElementById('answer-hint');
    if (hint) hint.textContent = t(state.phase !== 'question' ? 'next' : answerPending ? 'sending' : locked?.key === roundKey(state) ? locked.confirmed ? 'locked' : 'answerUncertain' : remaining() === 0 ? 'closed' : 'choose');
  }
  languageButton.addEventListener('change', () => {
    language = LANGUAGE_ORDER.includes(languageButton.value) ? languageButton.value : 'he'; picked = true; storage.set(LANGUAGE_KEY, language); storage.set('kavpop.language.chosen', '1'); render(true);
  });
  window.addEventListener('online', () => poll());
  window.addEventListener('offline', () => { connected = false; errorKey = 'network'; render(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); poll(); } });
  setInterval(() => { tick(); if (connected && Date.now() - lastSuccess >= 5000) { connected = false; render(); } }, 200);
  setInterval(poll, 1000);
  render(true); if (token) poll();
})();
