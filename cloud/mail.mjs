// The emails with a code that confirm a customer's address (cloud/hub.mjs, "confirming the email address").
// They are sent by Cloudflare Email Sending through the CODE_MAIL binding, from a do-not-reply address, to the
// customer only: nobody is copied, and there is no reply address. Setting up the sending domain: CLOUD.md.
export const CODE_FROM = 'do-not-reply@mail.kavpop.com'; // also in wrangler.jsonc, allowed_sender_addresses
export const CODE_MINUTES = 30;

const TEXT = {
  he: { subject: 'הקוד שלכם ל-KavPop!', lead: 'כדי לאשר את האימייל שלכם ב-KavPop!, כתבו את הקוד הזה באתר:', time: `הקוד טוב ל-${CODE_MINUTES} דקות.`, ignore: 'לא ביקשתם קוד? אפשר להתעלם מההודעה. אל תתנו את הקוד לאף אחד.', reply: 'אין מענה בכתובת הזאת. לעזרה:' },
  en: { subject: 'Your KavPop! code', lead: 'To confirm your email address on KavPop!, type this code on the site:', time: `The code works for ${CODE_MINUTES} minutes.`, ignore: 'Did not ask for a code? You can ignore this email. Do not give the code to anyone.', reply: 'Replies to this address are not read. For help:' },
  yi: { subject: 'אייער KavPop! קאד', lead: 'כדי צו באשטעטיגן אייער אימעיל ביי KavPop!, שרייבט דעם קאד אויפן זייטל:', time: `דער קאד ארבעט ${CODE_MINUTES} מינוט.`, ignore: 'איר האט נישט געבעטן קיין קאד? איר קענט איגנארירן דעם אימעיל. גיט נישט דעם קאד פאר קיינעם.', reply: 'מען ליינט נישט קיין ענטפערס אויף דעם אדרעס. פאר הילף:' },
  fr: { subject: 'Votre code KavPop!', lead: 'Pour confirmer votre adresse e-mail sur KavPop!, saisissez ce code sur le site :', time: `Le code est valable ${CODE_MINUTES} minutes.`, ignore: 'Vous n’avez pas demandé de code ? Ignorez cet e-mail. Ne donnez le code à personne.', reply: 'Les réponses à cette adresse ne sont pas lues. Pour obtenir de l’aide :' }
};
const SUPPORT = 'support@kavpop.com';

// Nothing a visitor typed goes in the message, so it cannot be used to send someone else a text.
export function codeMessage(to, code, language) {
  const lang = Object.hasOwn(TEXT, language) ? language : 'en', t = TEXT[lang], dir = ['he', 'yi'].includes(lang) ? 'rtl' : 'ltr';
  return {
    from: { email: CODE_FROM, name: 'KavPop!' }, to, subject: `${code} · ${t.subject}`,
    text: `${t.lead}\n\n${code}\n\n${t.time}\n${t.ignore}\n\n${t.reply} ${SUPPORT}\n`,
    html: `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#f7f2ff;font-family:Arial,Helvetica,sans-serif;color:#1a0a24">
<div dir="${dir}" style="max-width:480px;margin:0 auto;padding:24px">
<div style="background:#1b0e4d;color:#ffc81f;border-radius:16px 16px 0 0;padding:16px 22px;font-size:22px;font-weight:bold"><span dir="ltr">KavPop!</span></div>
<div style="background:#fff;border-radius:0 0 16px 16px;padding:20px 22px;font-size:16px;line-height:1.5"><p style="margin:0 0 14px">${t.lead}</p>
<p dir="ltr" style="margin:0 0 14px;font-size:34px;font-weight:bold;letter-spacing:6px;text-align:center">${code}</p>
<p style="margin:0 0 14px">${t.time}</p><p style="margin:0;font-size:13px;color:#5f5880">${t.ignore}<br>${t.reply} <a href="mailto:${SUPPORT}" style="color:#7b1fff">${SUPPORT}</a></p></div>
</div></body></html>`
  };
}

// 'sent', 'refused' (this address cannot get mail) or 'down' (our side: not set up yet, over the daily limit, an
// outage). Only the error's code is logged, never the address or the message.
const REFUSED = new Set(['E_RECIPIENT_SUPPRESSED', 'E_DELIVERY_FAILED', 'E_VALIDATION_ERROR']);
export async function sendCode(env, to, code, language) {
  if (!env.CODE_MAIL) return 'down';
  try { await env.CODE_MAIL.send(codeMessage(to, code, language)); return 'sent'; }
  catch (error) {
    console.error('code email', error?.code || error?.name || 'failed');
    return REFUSED.has(error?.code) ? 'refused' : 'down';
  }
}
