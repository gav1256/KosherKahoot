'use strict';
// The site's language setting, shared by every page (and the player screen):
//   main language   (he, en, yi or fr): the big line, and the page's direction
//   second language (he, en, yi, fr or none): a small line under it
// Load this in <head> before site.js. Text is given as (Hebrew, English[, Yiddish,
// French]); a missing Yiddish line is looked up by the Hebrew in YI, a missing French
// line by the English in FR. Yiddish and French: please have a native speaker review.
window.KPLang = (() => {
  const MAIN_KEY = 'partyline.player.language', SECOND_KEY = 'kavpop.language.second', CHOSEN_KEY = 'kavpop.language.chosen';
  const LANGS = ['he', 'en', 'yi', 'fr'];
  // Each language's own name, and its name in English (for the small line).
  const NAMES = { he: ['עברית', 'Hebrew'], en: ['English', 'English'], yi: ['ייִדיש', 'Yiddish'], fr: ['Français', 'French'] };
  const RTL = new Set(['he', 'yi']);
  const dir = lang => RTL.has(lang) ? 'rtl' : 'ltr';
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* optional */ } },
  };
  // The home page has one address per language (/he, /en, /yi, /fr): its language is the main one.
  const HOME_PATHS = { he: '/he', en: '/en', yi: '/yi', fr: '/fr' };
  // The plain address (/) has none: the server puts the visitor's country's page there and marks it data-home-auto.
  const page = document.documentElement.dataset, homeLang = page.homeLang, homeAuto = page.homeAuto !== undefined;
  const savedMain = store.get(MAIN_KEY), savedSecond = store.get(SECOND_KEY);
  // Hebrew used to be saved for everyone who opened the home page, so on its own it is not a choice.
  const choice = LANGS.includes(savedMain) && (savedMain !== 'he' || store.get(CHOSEN_KEY) || savedSecond) ? savedMain : null;
  // Someone who chose another language and opens the plain address goes to their page.
  // (Search engines keep no choice. They reach every language at its own address.)
  if (homeAuto && choice && choice !== homeLang) location.replace(`${HOME_PATHS[choice]}${location.search}${location.hash}`);
  // With no choice, the language of the visitor's country: Hebrew in Israel, English elsewhere (cloud/worker.mjs).
  const byCountry = LANGS.includes(page.defaultLang) ? page.defaultLang : 'he';
  let primary = LANGS.includes(homeLang) ? homeLang : choice || byCountry;
  if (homeLang && !homeAuto) { store.set(MAIN_KEY, homeLang); store.set(CHOSEN_KEY, '1'); }
  // Second language: what was chosen; with nothing chosen, English under Hebrew, else none.
  let secondary = savedSecond === 'none' ? null : LANGS.includes(savedSecond) ? savedSecond : primary === 'he' && !savedSecond ? 'en' : null;
  if (secondary === primary) secondary = null;
  document.documentElement.lang = primary;
  document.documentElement.dir = dir(primary);
  document.documentElement.dataset.lang2 = secondary || 'none';

  const YI = {
    // confirming the email address
    'לא הצלחנו לשלוח אימייל לכתובת הזאת. בדקו אותה ונסו שוב.': 'מיר האבן נישט געקענט שיקן קיין אימעיל צו דעם אדרעס. קוקט אים איבער און פרובירט נאכאמאל.',
    'לא הצלחנו לשלוח את האימייל עכשיו. נסו שוב מאוחר יותר.': 'מיר האבן נישט געקענט שיקן דעם אימעיל יעצט. פרובירט שפעטער נאכאמאל.',
    'שלחנו קוד לאימייל הזה. כתבו אותו כאן.': 'מיר האבן געשיקט א קאד צו דעם אימעיל. שרייבט אים דא.',
    'לא הגיע? בדקו גם בתיקיית הספאם. הקוד טוב ל-30 דקות.': 'נישט אנגעקומען? קוקט אויך אין ספעם. דער קאד ארבעט 30 מינוט.',
    'שליחה שוב': 'שיקט נאכאמאל',
    'שלחנו שוב.': 'נאכאמאל געשיקט.',
    'אישור האימייל': 'באשטעטיגט אייער אימעיל',
    'אישור': 'באשטעטיגן',
    'נשלח לכם קוד, כדי לוודא שהאימייל הזה שלכם.': 'מיר וועלן אייך שיקן א קאד, צו זיין זיכער אז דער אימעיל איז אייערער.',
    'שלחו לי קוד': 'שיקט מיר א קאד',
    'תודה! האימייל אושר.': 'א דאנק! דער אימעיל איז באשטעטיגט.',
    'פתיחת החשבון': 'עפנט מיין חשבון',
    'שינוי האימייל': 'טוישן דעם אימעיל',
    'מחיקת החשבון': 'אויסמעקן דעם חשבון', 'מחיקת החשבון לתמיד': 'אויסמעקן מיין חשבון אויף אייביג', 'החשבון נמחק.': 'דער חשבון איז אויסגעמעקט.', 'לדף הבית': 'צום הויפט־בלאט',
    'החשבון, המשחקים, השאלות והתמונות יימחקו לתמיד, וגם מנוי, כרטיסים ודקות טלפון שנשארו. אם פתוחים טלפונים במשחק, קודם מחויבים הטלפונים שהצטרפו. אי אפשר לבטל את המחיקה. רישומי תשלום נשמרים כנדרש בחוק.': 'דער חשבון, די שפילן, די פראגעס און די בילדער ווערן אויסגעמעקט אויף אייביג, און אויך אן אבאנענט, בילעטן און טעלעפאן־מינוטן וואס זענען געבליבן. אויב א שפיל האט אפענע טעלעפאנען, ווערן קודם גערעכנט די וואס זענען אריין. מען קען עס נישט צוריקציען. באצאל־רעקארדס ווערן געהאלטן ווי דאס געזעץ פארלאנגט.',
    // top bar, footer, home
    'הצטרפות למשחק': 'אריינגיין אין א שפיל', 'הקוד שעל המסך': 'דער קאד אויפן סקרין', 'לא מצאנו משחק עם הקוד הזה': 'מיר האבן נישט געפונען קיין שפיל מיט דעם קאד',
    'כניסה למשחק': 'גייט אריין', 'להנחות משחק': 'פירן א שפיל', 'המשחקים שלי': 'מיינע שפילן', 'פתיחת חשבון': 'עפנט א חשבון',
    'משחק כאורח, בלי הרשמה': 'שפילט אלס גאסט, אן רעגיסטרירן', 'המשחק שלי כאורח': 'מיין גאסט־שפיל', 'המשחק שלי': 'מיין שפיל', 'מחירים': 'פרייזן', 'יציאה': 'ארויסגיין', 'גם שלנו': 'אויך פון אונז', 'כניסה': 'אריינגיין',
    'משחק אורח נמחק אחרי יום. שמרו את השאלות כקובץ zip ופתחו אותו בפעם הבאה.': 'א גאסט־שפיל ווערט אויסגעמעקט נאך א טאג. היט אפ די פראגעס אלס zip און עפנט עס די קומענדיגע מאל.',
    'תנאי שימוש': 'באנוץ־תנאים', 'פרטיות': 'פריוואטקייט', 'הצעות': 'פארשלאגן', 'שפה': 'שפראך', 'שפה ראשית': 'הויפט־שפראך', 'שפה שנייה': 'צווייטע שפראך', 'בלי': 'קיינע',
    'כל המשחקים': 'אלע שפילן',
    'מטבע': 'וואלוטע', 'כמה טלפונים יתקשרו?': 'וויפיל טעלעפאנען וועלן אריינרופן?', 'תשלום לפי טלפון': 'באצאלן לויט טעלעפאן',
    'בוחרים בדף "המשחקים שלי" כמה טלפונים יתקשרו.': 'אויף "מיינע שפילן" קלייבט מען וויפיל טעלעפאנען וועלן אריינרופן.',
    'הסכום הגבוה ביותר נתפס בכרטיס, אבל עוד לא מחויב.': 'די העכסטע סומע ווערט געהאלטן אויפן קארטל, אבער נישט גערעכנט.',
    'אחרי המשחק מחויבים רק על הטלפונים שהצטרפו. השאר משתחרר.': 'נאך די שפיל צאלט מען נאר פאר די טעלעפאנען וואס זענען אריין. די רעשט ווערט פריי.',
    'שיחות טלפון במשחק': 'טעלעפאן־רופן אין די שפיל', 'פתיחת הטלפונים': 'עפענען די טעלעפאנען', 'סיימנו, לסגור ולחייב': 'פארטיג: פארמאכן און צאלן',
    'המשחק קטן, אז עד עכשיו זה חינם.': 'די שפיל איז קליין, איז עס ביז יעצט אומזיסט.', 'הטלפונים נסגרו והחיוב בדרך.': 'די טעלעפאנען זענען צו און די צאלונג איז אונטערוועגס.',
    'הטלפונים פתוחים. עוד לא חויבתם.': 'די טעלעפאנען זענען אפן. איר האט נאך נישט באצאלט.', 'לא חויבתם. הסכום בכרטיס השתחרר.': 'איר האט נישט באצאלט. די סומע אויפן קארטל איז פריי.',
    'לסגור את הטלפונים ולחייב עכשיו? השיחות שעדיין פתוחות יינתקו.': 'פארמאכן די טעלעפאנען און צאלן יעצט? די רופן וואס זענען נאך אפן וועלן זיך ענדיגן.',
    'המנוי או הכרטיס מכסה את כולם, אז עד עכשיו אין מה לשלם.': 'דער אבאנענט אדער קארטל דעקט זיי אלע, איז ביז יעצט נישטא וואס צו צאלן.',
    // my games
    'תודה! המנוי פעיל.': 'א דאנק! דער אבאנעמענט איז אקטיוו.', 'תודה! הדקות נוספו.': 'א דאנק! די מינוטן זענען צוגעלייגט.', 'תודה! הכרטיס למשחק פעיל.': 'א דאנק! דער שפיל־בילעט איז אקטיוו.',
    'עוד שחקנים וטלפון': 'מער שפילער און טעלעפאן', 'לפי התאריך': 'לויטן דאטום', 'חנוכה: יוונים מול חשמונאים': 'חנוכה: יוונים קעגן חשמונאים', 'חיות, בלי קבוצות': 'חיות, אן גרופעס',
    'ללא הגבלה': 'אן א שיעור', 'חינם': 'אומזיסט', 'חינם · מבצע השקה': 'אומזיסט · אריינפיר־אנבאט', 'משחק גדול יותר': 'א גרעסערע שפיל', 'כרטיס אשראי': 'קרעדיט־קארטל', 'איך לשלם?': 'ווי צו באצאלן?', 'ביטול': 'אפשטעלן', 'מנוי': 'אבאנעמענט', 'כרטיס משחק': 'שפיל־בילעט',
    'משחק אורח: נמחק אחרי יום בלי שימוש. שמרו את השאלות כקובץ zip במסך המנחה.': 'גאסט־שפיל: ווערט אויסגעמעקט נאך א טאג אן באנוץ. היט אפ די פראגעס אלס zip אויפן פירער־סקרין.',
    'מסך המנחה': 'פירער־סקרין', 'לוח למקרן': 'טאוול פארן פראיעקטאר', 'קישור לשחקנים': 'לינק פאר שפילער', 'שליחת שאלות': 'שיקט פראגעס', 'שאלות שנשלחו': 'געשיקטע פראגעס',
    'דמויות': 'פיגורן', 'מחיקת המשחק': 'מעקט אויס די שפיל', 'משחק חדש': 'נייע שפיל', 'שם המשחק (בכל שפה)': 'נאמען פון דער שפיל (אין יעדער שפראך)', 'השפה הראשית של החידון': 'די הויפט־שפראך פון דער קוויז', 'השאלות והתשובות נכתבות בשפות האלה. אפשר לשנות אחר כך בסדנת החידון.': 'די פראגעס און ענטפערס ווערן געשריבן אין די שפראכן. מען קען עס טוישן שפעטער אין דער קוויז־ווערקשטאט.', 'יצירה': 'שאפט',
    'כדי לשמור משחקים, פתחו חשבון.': 'כדי אפצוהיטן שפילן, עפנט א חשבון.', 'חשבון חינם': 'אומזיסטער חשבון', 'הצטרפות למנוי': 'ווערט אן אבאנענט', 'עדיין אין משחקים': 'נאך קיין שפילן',
    'למחוק את המשחק וכל השאלות שלו?': 'אויסמעקן די שפיל מיט אלע אירע פראגעס?',
    // prices
    'התשלום לא הושלם. לא חויבתם.': 'די צאלונג איז נישט פארענדיגט. מען האט נישט אראפגענומען קיין געלט.', 'התשלום התקבל אבל עוד לא הופעל. נא לפנות למנהל האתר.': 'די צאלונג איז באקומען אבער נאך נישט אקטיוו. ביטע ווענדט אייך צום זייטל־פארוואלטער.',
    'מצב ניסיון: התשלומים לא אמיתיים.': 'פרואוו־מאדע: די צאלונגען זענען נישט אמת.', 'להתחיל': 'הייבט אן', 'הארכת המנוי': 'פארלענגערט דעם אבאנעמענט', 'הצטרפות': 'שליסט אייך אן',
    'משחק גדול חד-פעמי': 'איין גרויסע שפיל', 'קונים את הכרטיס בדף "המשחקים שלי", ליד המשחק.': 'דעם בילעט קויפט מען אויפן בלאט "מיינע שפילן", לעבן דער שפיל.',
    // sign in
    'סיסמת האתר': 'זייטל־פאראל', 'שם': 'נאמען', 'אימייל': 'אימעיל', 'סיסמה': 'פאראל', 'לפחות 6 תווים': 'אמווייניגסטנס 6 אותיות',
    'יש לי חשבון': 'איך האב א חשבון', 'חשבון חדש': 'נייער חשבון', 'שכחתם סיסמה? מנהל האתר יכול לקבוע לכם סיסמה חדשה.': 'פארגעסן דאס פאראל? דער זייטל־פארוואלטער קען אייך שטעלן א נייעם.',
    'הסיסמה לא נכונה': 'דאס פאראל איז נישט ריכטיג', 'האימייל או הסיסמה לא נכונים': 'דער אימעיל אדער דאס פאראל איז נישט ריכטיג', 'כבר יש חשבון עם האימייל הזה': 'עס איז שוין דא א חשבון מיט דעם אימעיל',
    // two-step sign-in
    'הקוד לא נכון': 'דער קאד איז נישט ריכטיג', 'עבר יותר מדי זמן. התחילו שוב.': 'עס האט געדויערט צו לאנג. הייבט אן פונדאסניי.', 'יותר מדי ניסיונות. חכו קצת ונסו שוב.': 'צו פיל פרואוון. ווארט א ביסל און פרובירט נאכאמאל.',
    'קוד גיבוי': 'באקאפ־קאד', 'הקוד (6 ספרות)': 'דער קאד (6 ציפערן)', 'קודי גיבוי': 'באקאפ־קאדן', 'הורדה כקובץ': 'לאדט אראפ אלס טעקע', 'כל קוד עובד פעם אחת. קודים חדשים מבטלים את אלה.': 'יעדער קאד ארבעט איין מאל. נייע קאדן מאכן די אויס.', 'העתקה': 'קאפירט', 'הועתק': 'קאפירט ✓', 'שמרתי אותם': 'איך האב זיי אפגעהיטן',
    'התקשרו לאחד המספרים האלה מהטלפון השמור בחשבון. תשמעו קוד; כתבו אותו כאן.': 'רופט איינעם פון די נומערן פונעם טעלעפאן וואס איז אפגעהיטן אין אייער חשבון. איר וועט הערן א קאד; שרייבט אים דא.',
    'המספר שלכם צריך להיות גלוי (לא חסוי). הקוד טוב ל-10 דקות.': 'אייער נומער טאר נישט זיין באהאלטן. דער קאד ארבעט 10 מינוט.',
    'שמרו אותם במקום בטוח. כל קוד עובד פעם אחת, אם הטלפון לא אצלכם. הם לא יוצגו שוב.': 'היט זיי אפ אין א זיכערן ארט. יעדער קאד ארבעט איין מאל, אויב איר האט נישט דעם טעלעפאן. מען וועט זיי נישט ווייזן נאכאמאל.',
    'ישראל': 'ארץ ישראל', 'ארה״ב / קנדה': 'אמעריקע / קאנאדע', 'בריטניה': 'ענגלאנד', 'צרפת': 'פראנקרייך', 'אחר (מתחילים ב-+)': 'אנדערע (הייבט אן מיט +)', 'מדינה': 'לאנד',
    'כניסה בשני שלבים': 'אריינגיין אין צוויי טריט', 'הטלפון שממנו תתקשרו': 'דער טעלעפאן פון וועלכן איר וועט רופן', 'המשך': 'ווייטער', 'הפעלה': 'אנצינדן', 'כיבוי': 'אויסלעשן',
    'פועלת. נכנסים עם סיסמה ושיחה מהטלפון השמור.': 'אנגעצונדן. מען גייט אריין מיט א פאראל און א רוף פונעם אפגעהיטענעם טעלעפאן.', 'קודי גיבוי שנשארו': 'באקאפ־קאדן געבליבן', 'טלפון או קודים חדשים': 'נייער טעלעפאן אדער קאדן',
    'לא חובה. אחרי הסיסמה מתקשרים מהטלפון שלכם, שומעים קוד וכותבים אותו באתר.': 'נישט קיין מוז. נאכן פאראל רופט מען פון אייער טעלעפאן, מען הערט א קאד און מען שרייבט אים אויפן זייטל.',
    'שלב שני': 'צווייטער טריט', 'כתבו אחד מקודי הגיבוי ששמרתם.': 'שרייבט איינעם פון די באקאפ־קאדן וואס איר האט אפגעהיטן.',
    'פעם ראשונה: סרקו את הקוד עם אפליקציית אימות בטלפון (Google Authenticator, Microsoft Authenticator וכדומה), ואז כתבו את 6 הספרות שהיא מציגה.': 'ערשט מאל: סקענט דעם קאד מיט אן אויטענטיקאטאר־עפ אויפן טעלעפאן (Google Authenticator, Microsoft Authenticator אדער ענליכע), און שרייבט די 6 ציפערן וואס עס ווייזט.',
    'אי אפשר לסרוק? כתבו את המפתח הזה באפליקציה:': 'קענט נישט סקענען? שרייבט דעם שליסל אין די עפ:', 'פתחו את אפליקציית האימות בטלפון וכתבו את הקוד של KavPop.': 'עפנט די אויטענטיקאטאר־עפ אויפן טעלעפאן און שרייבט דעם קאד פאר KavPop.',
    'חזרה לקוד רגיל': 'צוריק צום געווענליכן קאד', 'אין לי את הטלפון': 'איך האב נישט דעם טעלעפאן', 'אין לכם גם קוד גיבוי? כתבו לנו ל-support@kavpop.com.': 'איר האט אויך נישט קיין באקאפ־קאד? שרייבט צו support@kavpop.com.',
    // send questions
    'המשחק לא נמצא': 'די שפיל איז נישט געפונען', 'התשובה הנכונה': 'דער ריכטיגער ענטפער', 'הסרת התשובה': 'נעמט אוועק דעם ענטפער', 'הסרה': 'נעמט אוועק',
    'כתבו את השאלה כאן': 'שרייבט די פראגע דא', 'תשובות · סמנו ✓ ליד כל תשובה נכונה': 'ענטפערס · צייכנט ✓ לעבן יעדן ריכטיגן', '📷 הוספת תמונה (לא חובה)': '📷 לייגט צו א בילד (נישט מוז)',
    'על המסך התמונה מתחילה מוגדלת ולאט מתרחקת. לחצו על התמונה כדי לבחור מה רואים קודם.': 'אויפן סקרין הייבט זיך דאס בילד אן פארגרעסערט און גייט פאמעלעך אוועק. דריקט אויפן בילד צו קלייבן וואס מען זעט פריער.',
    'לחצו לבחירת נקודה': 'דריקט צו קלייבן דעם פונקט', 'מה רואים בהתחלה': 'וואס מען זעט צום אנהייב', 'כמה מוגדל בהתחלה': 'וויפיל פארגרעסערט צום אנהייב', 'הסרת התמונה': 'נעמט אוועק דאס בילד',
    '+ תשובה': '+ ענטפער', 'שניות': 'סעקונדעס', 'שליחת שאלה / שאלות': 'שיקט א פראגע / פראגעס', 'השם שלכם (לא חובה)': 'אייער נאמען (נישט מוז)',
    '1 עד 4 תשובות. אפשר להוסיף כמה שאלות שרוצים.': '1 ביז 4 ענטפערס. מען קען צולייגן וויפיל פראגעס מען וויל.',
    'עברית, אנגלית או שתיהן. 1 עד 4 תשובות. אפשר להוסיף כמה שאלות שרוצים.': 'עברית, ענגליש אדער ביידע. 1 ביז 4 ענטפערס. מען קען צולייגן וויפיל פראגעס מען וויל.',
    '+ שאלה נוספת': '+ נאך א פראגע', 'שליחת השאלה': 'שיקט די פראגע', 'תודה! השאלה נשלחה ומחכה לאישור.': 'א דאנק! די פראגע איז געשיקט און ווארט אויף באשטעטיגונג.',
    'בחרו תמונה מסוג JPG, PNG, WebP או GIF.': 'קלייבט א בילד פון טיפ JPG, PNG, WebP אדער GIF.', 'מעלה את התמונה…': 'מען לאדט ארויף דאס בילד…', 'התמונה גדולה מדי (עד 8MB)': 'דאס בילד איז צו גרויס (ביז 8MB)',
    'כתבו את השאלה': 'שרייבט די פראגע', 'כתבו לפחות תשובה אחת': 'שרייבט אמווייניגסטנס איין ענטפער', 'סמנו ✓ ליד התשובה הנכונה (אפשר יותר מאחת)': 'צייכנט ✓ לעבן דעם ריכטיגן ענטפער (מע קען צייכענען מער ווי איינס)', 'כתבו לפחות שאלה אחת': 'שרייבט אמווייניגסטנס איין פראגע',
    // suggestions
    'הצעות ומשוב': 'פארשלאגן און באמערקונגען', 'רעיון לשיפור, תקלה שמצאתם או שאלה? כתבו לנו כאן.': 'אן אידעע פאר א פארבעסערונג, א פעלער וואס איר האט געפונען אדער א פראגע? שרייבט אונז דא.',
    'סוג': 'סארט', 'הצעה': 'פארשלאג', 'תקלה': 'פעלער', 'שאלה': 'פראגע', 'משוב': 'באמערקונג', 'ההודעה': 'די מעלדונג', 'שם (לא חובה)': 'נאמען (נישט מוז)',
    'אל תכתבו כאן פרטים אישיים כמו טלפון או אימייל.': 'שרייבט נישט דא פערזענליכע פרטים ווי טעלעפאן אדער אימעיל.', 'שליחה': 'שיקט', 'תודה! ההודעה נשלחה.': 'א דאנק! די מעלדונג איז געשיקט.',
    'לא הצלחנו לשלוח. נסו שוב.': 'מען האט נישט געקענט שיקן. פרובירט נאכאמאל.',
    // terms and privacy pages
    'הנוסח המחייב הוא העברי.': 'דער גילטיגער טעקסט איז דער העברעישער.',
  };
  const FR = {
    // confirming the email address
    'We could not send an email to this address. Check it and try again.': 'Impossible d’envoyer un e-mail à cette adresse. Vérifiez-la et réessayez.',
    'We could not send the email right now. Try again later.': 'Impossible d’envoyer l’e-mail pour le moment. Réessayez plus tard.',
    'We sent a code to this email address. Type it here.': 'Nous avons envoyé un code à cette adresse e-mail. Saisissez-le ici.',
    'Nothing there? Check the spam folder too. The code works for 30 minutes.': 'Rien reçu ? Regardez aussi dans les courriers indésirables. Le code est valable 30 minutes.',
    'Send it again': 'Renvoyer',
    'Sent again.': 'Renvoyé.',
    'Confirm your email': 'Confirmez votre e-mail',
    'Confirm': 'Confirmer',
    'We will send you a code, to make sure this email address is yours.': 'Nous vous enverrons un code, pour vérifier que cette adresse e-mail est bien la vôtre.',
    'Send me a code': 'Envoyez-moi un code',
    'Thank you! Your email is confirmed.': 'Merci ! Votre e-mail est confirmé.',
    'Open my account': 'Ouvrir mon compte',
    'Change the email': 'Changer l’e-mail',
    'Delete account': 'Supprimer le compte', 'Delete my account for good': 'Supprimer définitivement mon compte', 'Your account was deleted.': 'Votre compte a été supprimé.', 'Home page': 'Page d’accueil',
    'Your account, games, questions and pictures are deleted for good, and so are any membership, passes and phone minutes you have left. If a game has phones open, the phones that joined are charged first. This cannot be undone. Payment records are kept as the law requires.': 'Votre compte, vos jeux, vos questions et vos images sont supprimés définitivement, ainsi que l’abonnement, les pass et les minutes de téléphone restants. Si une partie a des téléphones ouverts, ceux qui ont rejoint sont d’abord débités. C’est irréversible. Les données de paiement sont conservées comme la loi l’exige.',
    'Join a game': 'Rejoindre une partie', 'The code on the screen': 'Le code à l’écran', 'No game has this code': 'Aucune partie avec ce code',
    'Join': 'Entrer', 'Host a game': 'Animer une partie', 'My games': 'Mes parties', 'Create an account': 'Créer un compte',
    'Play as a guest, no sign-up': 'Jouer en invité, sans inscription', 'My guest game': 'Ma partie invité', 'Prices': 'Tarifs', 'Sign out': 'Déconnexion', 'Also by us: CallKav': 'Aussi chez nous : CallKav', 'Sign in': 'Connexion', 'My game': 'Ma partie',
    'A guest game is deleted after a day. Save your questions as a zip file and open it next time.': 'Une partie invité est supprimée après un jour. Enregistrez vos questions en fichier zip et rouvrez-le la prochaine fois.',
    'Currency': 'Devise', 'Terms': 'Conditions d’utilisation', 'Privacy': 'Confidentialité', 'Suggestions': 'Suggestions', 'Language': 'Langue', 'Main language': 'Langue principale', 'Second language': 'Deuxième langue', 'None': 'Aucune',
    'All games': 'Toutes les parties',
    'How many phones will call in?': 'Combien de téléphones appelleront ?', 'Pay per phone': 'Paiement par téléphone',
    'On "My games", choose how many phones will call in.': 'Dans « Mes parties », choisissez combien de téléphones appelleront.',
    'The most you could pay is held on your card, not charged.': 'Le montant maximal est bloqué sur votre carte, pas débité.',
    'After the game you pay only for the phones that joined. The rest is released.': 'Après la partie, vous ne payez que les téléphones qui ont rejoint. Le reste est débloqué.',
    'Phone calls in this game': 'Appels dans cette partie', 'Open the phones': 'Ouvrir les téléphones', 'We are done: close and pay': 'Terminé : fermer et payer',
    'It is a small game, so it is free so far.': 'C’est une petite partie : c’est gratuit pour l’instant.', 'The phones are closed and the charge is on its way.': 'Les téléphones sont fermés et le débit est en cours.',
    'The phones are open. You have not been charged yet.': 'Les téléphones sont ouverts. Vous n’avez pas encore été débité.', 'You were not charged. The hold on your card was released.': 'Vous n’avez pas été débité. Le montant bloqué a été libéré.',
    'Close the phones and pay now? Calls still on the line will end.': 'Fermer les téléphones et payer maintenant ? Les appels encore en cours seront coupés.',
    'Your membership or pass covers them all, so there is nothing to pay so far.': 'Votre abonnement ou pass les couvre tous : rien à payer pour l’instant.',
    'Thank you! Your membership is on.': 'Merci ! Votre abonnement est actif.', 'Thank you! The minutes were added.': 'Merci ! Les minutes ont été ajoutées.', 'Thank you! The game pass is on.': 'Merci ! Le pass de partie est actif.',
    'More players and phone': 'Plus de joueurs et téléphone', 'By date': 'Selon la date', 'Hanukkah: Greeks vs Maccabees': 'Hanoukka : Grecs contre Maccabées', 'Animals, no teams': 'Animaux, sans équipes',
    'Unlimited': 'Illimité', 'Free': 'Gratuit', 'Free · launch offer': 'Gratuit · offre de lancement', 'A bigger game': 'Une partie plus grande', 'Card · Apple Pay · Google Pay': 'Carte · Apple Pay · Google Pay', 'How would you like to pay?': 'Comment voulez-vous payer ?', 'Cancel': 'Annuler', 'Member': 'Abonné', 'Game pass': 'Pass de partie',
    'Guest game: deleted after a day unused. Save the questions as a zip on the host screen.': 'Partie invité : supprimée après un jour sans utilisation. Enregistrez les questions en zip sur l’écran de l’animateur.',
    'Host screen': 'Écran de l’animateur', 'Projector board': 'Tableau pour projecteur', 'Players link': 'Lien des joueurs', 'Send questions': 'Envoyer des questions', 'Sent questions': 'Questions envoyées',
    'Characters': 'Personnages', 'Delete game': 'Supprimer la partie', 'New game': 'Nouvelle partie', 'Game name (any language)': 'Nom de la partie (dans n’importe quelle langue)', 'Main quiz language': 'Langue principale du quiz', 'Questions and answers are written in these languages. You can change them later in the quiz workshop.': 'Les questions et les réponses s’écrivent dans ces langues. Vous pourrez les changer plus tard dans l’atelier du quiz.', 'Create': 'Créer',
    'Make an account to keep your games.': 'Créez un compte pour garder vos parties.', 'Free account': 'Compte gratuit', 'Become a member': 'S’abonner', 'No games yet': 'Pas encore de parties',
    'Delete this game and all its questions?': 'Supprimer cette partie et toutes ses questions ?',
    'The payment was not finished. You were not charged.': 'Le paiement n’a pas abouti. Vous n’avez pas été débité.', 'Your payment was received but is not on yet. Please contact the site admin.': 'Votre paiement a été reçu mais n’est pas encore actif. Contactez l’administrateur du site.',
    'Test mode: payments are not real.': 'Mode test : les paiements ne sont pas réels.', 'Start': 'Commencer', 'Membership': 'Abonnement', 'Extend': 'Prolonger',
    'One big game': 'Une grande partie', 'Buy the pass on "My games", next to the game.': 'Achetez le pass sur « Mes parties », à côté de la partie.',
    'Site password': 'Mot de passe du site', 'Name': 'Nom', 'Email': 'E-mail', 'Password': 'Mot de passe', 'At least 6 characters': 'Au moins 6 caractères',
    'I have an account': 'J’ai un compte', 'New account': 'Nouveau compte', 'Forgot your password? The site admin can set a new one for you.': 'Mot de passe oublié ? L’administrateur du site peut vous en donner un nouveau.',
    'That password is not right': 'Ce mot de passe n’est pas correct', 'The email or password is not right': 'L’e-mail ou le mot de passe n’est pas correct', 'There is already an account with this email': 'Un compte existe déjà avec cet e-mail',
    'That code is not right': 'Ce code n’est pas correct', 'This took too long. Start again.': 'Le délai est dépassé. Recommencez.', 'Too many tries. Wait a while and try again.': 'Trop d’essais. Attendez un peu, puis réessayez.',
    'Backup code': 'Code de secours', 'The code (6 digits)': 'Le code (6 chiffres)', 'Backup codes': 'Codes de secours', 'Download': 'Télécharger', 'Each code works once. Making new codes cancels these.': 'Chaque code sert une seule fois. De nouveaux codes annulent ceux-ci.', 'Copy': 'Copier', 'Copied': 'Copié', 'I saved them': 'Je les ai enregistrés',
    'Call one of these numbers from the phone saved in your account. You will hear a code; type it here.': 'Appelez l’un de ces numéros depuis le téléphone enregistré dans votre compte. Vous entendrez un code ; saisissez-le ici.',
    'Your number must not be hidden. The code works for 10 minutes.': 'Votre numéro ne doit pas être masqué. Le code est valable 10 minutes.',
    'Keep these somewhere safe. Each works once, if you do not have your phone. They will not be shown again.': 'Gardez-les en lieu sûr. Chacun sert une seule fois, si vous n’avez pas votre téléphone. Ils ne seront plus affichés.',
    'Israel': 'Israël', 'US / Canada': 'États-Unis / Canada', 'UK': 'Royaume-Uni', 'France': 'France', 'Other (start with +)': 'Autre (commencez par +)', 'Country': 'Pays',
    'Two-step sign-in': 'Connexion en deux étapes', 'The phone you will call from': 'Le téléphone depuis lequel vous appellerez', 'Continue': 'Continuer', 'Turn on': 'Activer', 'Turn off': 'Désactiver',
    'On. You sign in with your password and a call from your saved phone.': 'Activée. Vous vous connectez avec votre mot de passe et un appel depuis votre téléphone enregistré.', 'Backup codes left': 'Codes de secours restants', 'New phone or codes': 'Nouveau téléphone ou nouveaux codes',
    'Optional. After your password you call from your own phone, hear a code and type it on the site.': 'Facultatif. Après le mot de passe, vous appelez depuis votre téléphone, vous entendez un code et vous le saisissez sur le site.',
    'Second step': 'Deuxième étape', 'Type one of the backup codes you saved.': 'Saisissez l’un des codes de secours enregistrés.',
    'First time: scan this with an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar), then type the 6 digits it shows.': 'Première fois : scannez ceci avec une application d’authentification (Google Authenticator, Microsoft Authenticator ou autre), puis saisissez les 6 chiffres affichés.',
    'Cannot scan? Type this key in the app:': 'Impossible de scanner ? Saisissez cette clé dans l’application :', 'Open the authenticator app on your phone and type the code for KavPop.': 'Ouvrez l’application d’authentification et saisissez le code de KavPop.',
    'Use the normal code': 'Utiliser le code normal', 'I do not have my phone': 'Je n’ai pas mon téléphone', 'No backup code either? Write to support@kavpop.com.': 'Pas de code de secours non plus ? Écrivez à support@kavpop.com.',
    'Game not found': 'Partie introuvable', 'Correct answer': 'Bonne réponse', 'Remove answer': 'Retirer la réponse', 'Remove': 'Retirer',
    'Answers · tap ✓ next to every correct one': 'Réponses · touchez ✓ à côté de chaque bonne réponse', 'Add a picture (optional)': 'Ajouter une image (facultatif)',
    'On the board the picture starts zoomed in and slowly zooms out. Tap the picture to choose what shows first.': 'Sur le tableau, l’image commence agrandie puis se dézoome lentement. Touchez l’image pour choisir ce qui apparaît d’abord.',
    'Tap to choose the spot': 'Touchez pour choisir le point', 'What shows first': 'Ce qui apparaît d’abord', 'Starting zoom': 'Zoom de départ', 'Remove picture': 'Retirer l’image',
    'Add answer': 'Ajouter une réponse', 'Seconds': 'Secondes', 'Send a question / questions': 'Envoyer une ou plusieurs questions', 'Your name (optional)': 'Votre nom (facultatif)',
    '1 to 4 answers. Add as many questions as you like.': '1 à 4 réponses. Ajoutez autant de questions que vous voulez.',
    'Hebrew, English or both. 1 to 4 answers. Add as many questions as you like.': 'Hébreu, anglais ou les deux. 1 à 4 réponses. Ajoutez autant de questions que vous voulez.',
    'Add another question': 'Ajouter une autre question', 'Send question': 'Envoyer la question', 'Thank you! Your question was sent and is waiting for approval.': 'Merci ! Votre question a été envoyée et attend d’être validée.',
    'Choose a JPG, PNG, WebP or GIF picture.': 'Choisissez une image JPG, PNG, WebP ou GIF.', 'Uploading the picture…': 'Envoi de l’image…', 'The picture is too large (up to 8 MB).': 'L’image est trop grande (8 Mo maximum).',
    'write the question.': 'écrivez la question.', 'write at least one answer.': 'écrivez au moins une réponse.', 'tap ✓ next to the correct answer (you can tick more than one).': 'touchez ✓ à côté de la bonne réponse (vous pouvez en cocher plusieurs).', 'Write at least one question.': 'Écrivez au moins une question.',
    'An idea, a bug you found or a question? Write to us here.': 'Une idée, un bug ou une question ? Écrivez-nous ici.',
    'Kind': 'Type', 'Suggestion': 'Suggestion', 'Bug': 'Bug', 'Question': 'Question', 'Feedback': 'Avis', 'Message': 'Message', 'Name (optional)': 'Nom (facultatif)',
    "Please don't include a phone number or email.": 'Merci de ne pas indiquer de numéro de téléphone ni d’e-mail.', 'Send': 'Envoyer', 'Thank you, it was sent.': 'Merci, c’est envoyé.',
    'Could not send. Please try again.': 'Envoi impossible. Veuillez réessayer.',
    'The binding text is the English one.': 'Le texte qui fait foi est la version anglaise.',
  };
  // Text in one language: an explicit line, else the dictionary, else Hebrew/English.
  function text(lang, he, en, yi, fr) {
    he = he ?? ''; en = en ?? '';
    if (lang === 'he') return he || en;
    if (lang === 'en') return en || he;
    if (lang === 'yi') return yi || YI[he] || he || en;
    return fr || FR[en] || en || he;
  }
  // The language the line really ends up in (a missing Yiddish line falls back to Hebrew).
  function shownLang(lang, he, en, yi, fr) {
    if (lang === 'yi' && !(yi || YI[he])) return he ? 'he' : 'en';
    if (lang === 'fr' && !(fr || FR[en])) return en ? 'en' : 'he';
    if (lang === 'he' && !he) return 'en';
    if (lang === 'en' && !en) return 'he';
    return lang;
  }
  // [{ lang, dir, text }] for the main line and, if set, the second line (never twice the same).
  function lines(he, en, yi, fr) {
    const out = [];
    for (const lang of [primary, secondary]) {
      if (!lang) continue;
      const value = text(lang, he, en, yi, fr); if (!value || out.some(x => x.text === value)) continue;
      const real = shownLang(lang, he, en, yi, fr);
      out.push({ lang: real, dir: dir(real), text: value });
    }
    return out;
  }
  function setPrimary(lang) {
    if (!LANGS.includes(lang)) return;
    store.set(MAIN_KEY, lang); store.set(CHOSEN_KEY, '1');
    if (secondary === lang) store.set(SECOND_KEY, 'none');
    else if (!store.get(SECOND_KEY)) store.set(SECOND_KEY, secondary || 'none');
  }
  function setSecondary(lang) { store.set(SECOND_KEY, LANGS.includes(lang) && lang !== primary ? lang : 'none'); }
  const locale = lang => ({ he: 'he-IL', en: 'en-GB', yi: 'yi', fr: 'fr-FR' })[lang] || 'he-IL';
  return { LANGS, NAMES, dir, text, lines, setPrimary, setSecondary, locale, HOME_PATHS, homeLang, YI, FR,
    get primary() { return primary; }, get secondary() { return secondary; } };
})();
