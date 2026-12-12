import dns from 'node:dns/promises';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';

const resendReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
const gmailReady = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

/** Emails go out through Resend (own domain) or, without it, through a Gmail account. */
export const emailEnabled = () => resendReady() || gmailReady();

/** Online, nobody gets an account without a confirmed address, even while emails are switched off. */
export const emailRequired = () => emailEnabled() || process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

/** False only when the domain certainly cannot receive mail. The emailed link is the real proof. */
export async function domainAcceptsMail(email, resolver = dns) {
  const domain = email.split('@').pop();
  const codes = [];
  try {
    const records = await resolver.resolveMx(domain);
    return records.some((r) => r.exchange && r.exchange !== '.');
  } catch (err) {
    if (err.code === 'ENOTFOUND' || err.code === 'EBADNAME') return false; // no such domain
    codes.push(err.code); // ENODATA: it exists without a mail record, so its own address must answer
  }
  try {
    await resolver.lookup(domain);
    return true;
  } catch (err) {
    if (err.code === 'ENOTFOUND' || codes[0] === 'ENODATA') return false;
    codes.push(err.code);
  }
  console.warn('Email domain check was inconclusive:', codes.join(', '));
  return true; // an outage on our side must not block a real person
}

/** Public address of the site. Never taken from the request, so links cannot be forged. */
export const siteUrl = () => {
  if (process.env.CLIENT_URL) return process.env.CLIENT_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:5173';
};

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const layout = ({ rtl, title, body, button, href, note }) => `<!doctype html>
<html lang="${rtl ? 'ar' : 'fr'}" dir="${rtl ? 'rtl' : 'ltr'}"><body style="margin:0;background:#f4f7f6;padding:32px 16px;font-family:Arial,sans-serif;color:#10211f">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:20px;padding:32px">
<p style="margin:0 0 24px;font-size:22px;font-weight:bold;color:#0d3d45">${rtl ? 'أطلسي' : 'atlassi'}</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.4">${title}</h1>
<div style="font-size:16px;line-height:1.7;color:#4a5f5c">${body}</div>
${href ? `<p style="margin:28px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#c2412a;color:#fff;text-decoration:none;padding:14px 28px;border-radius:999px;font-weight:bold">${button}</a></p>` : ''}
${note ? `<p style="margin:0;font-size:14px;line-height:1.6;color:#4a5f5c">${note}</p>` : ''}
</div></body></html>`;

async function send({ to, subject, html, text, replyTo }) {
  if (!resendReady()) {
    const gmail = nodemailer.createTransport({
      host: process.env.GMAIL_SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.GMAIL_SMTP_PORT) || 465,
      secure: !process.env.GMAIL_SMTP_PORT,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000,
      auth: { user: process.env.GMAIL_USER.trim(), pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, '') }
    });
    await gmail.sendMail({ from: { name: 'Atlassi', address: process.env.GMAIL_USER.trim() }, to, subject, html, text, replyTo });
    return;
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({ from: process.env.EMAIL_FROM, to, subject, html, text, ...(replyTo && { replyTo }) });
  if (error) throw new Error(`Email not sent: ${error.message}`);
}

const ACCOUNT_EMAILS = {
  verify: {
    path: 'verify',
    fr: {
      subject: 'Confirmez votre adresse e-mail',
      body: 'Appuyez sur le bouton pour confirmer votre adresse et ouvrir votre compte Atlassi.',
      button: 'Confirmer mon adresse',
      note: 'Ce lien est valable 24 heures. Si vous n’avez pas créé de compte, ignorez cet e-mail.',
    },
    ar: {
      subject: 'أكّد بريدك الإلكتروني',
      body: 'اضغط على الزر لتأكيد بريدك وفتح حسابك في أطلسي.',
      button: 'تأكيد بريدي',
      note: 'هذا الرابط صالح لمدة 24 ساعة. إذا لم تنشئ حساباً، تجاهل هذه الرسالة.',
    },
  },
  reset: {
    path: 'reset',
    fr: {
      subject: 'Choisissez un nouveau mot de passe',
      body: 'Vous avez demandé à changer le mot de passe de votre compte Atlassi.',
      button: 'Changer mon mot de passe',
      note: 'Ce lien est valable 1 heure. Si vous n’avez rien demandé, ignorez cet e-mail : votre mot de passe reste le même.',
    },
    ar: {
      subject: 'اختر كلمة مرور جديدة',
      body: 'لقد طلبت تغيير كلمة مرور حسابك في أطلسي.',
      button: 'تغيير كلمة المرور',
      note: 'هذا الرابط صالح لمدة ساعة واحدة. إذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.',
    },
  },
};

/** kind: 'verify' | 'reset' */
export async function sendAccountEmail(kind, { to, token, lang }) {
  const rtl = lang === 'ar';
  const copy = ACCOUNT_EMAILS[kind][rtl ? 'ar' : 'fr'];
  // The token sits after #, so it never reaches server logs
  const href = `${siteUrl()}/#${ACCOUNT_EMAILS[kind].path}=${token}`;
  await send({
    to,
    subject: copy.subject,
    html: layout({ rtl, title: copy.subject, body: copy.body, button: copy.button, href, note: copy.note }),
    text: `${copy.body}\n\n${href}\n\n${copy.note}`,
  });
}

/** Tells the Atlassi team about new activity. Never breaks the visitor's request. */
export async function notifyTeam({ subject, rows, replyTo }) {
  const to = process.env.NOTIFY_EMAIL || process.env.GMAIL_USER;
  if (!emailEnabled() || !to) return;
  const filled = rows.filter(([, value]) => value !== null && value !== undefined && value !== '');
  const href = `${siteUrl()}/admin`;
  try {
    await send({
      to,
      subject: subject.replace(/[\r\n]+/g, ' '),
      replyTo,
      html: layout({
        title: escapeHtml(subject),
        body: filled.map(([label, value]) => `<p style="margin:0 0 10px"><strong style="color:#10211f">${escapeHtml(label)}</strong><br>${escapeHtml(value).replace(/\n/g, '<br>')}</p>`).join(''),
        button: 'Ouvrir l’administration',
        href,
      }),
      text: `${filled.map(([label, value]) => `${label} : ${value}`).join('\n')}\n\n${href}`,
    });
  } catch (err) {
    console.error('Team notification failed:', err.message);
  }
}
