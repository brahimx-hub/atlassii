import dns from 'node:dns/promises';
import { ADMIN_PATH } from '../shared/adminPath.js';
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
  invite: {
    path: 'reset',
    fr: {
      subject: 'Votre espace propriétaire Atlassi',
      body: 'L’équipe Atlassi a ouvert votre espace propriétaire. Choisissez un mot de passe : vous y verrez les demandes de réservation de votre établissement, vos revenus, votre calendrier et les avis des clients.',
      button: 'Choisir mon mot de passe',
      note: 'Ce lien est valable 7 jours. Une question ? Écrivez-nous sur WhatsApp au 07 60 15 94 54.',
    },
    ar: {
      subject: 'فضاء المالك ديالك ف أطلسي',
      body: 'فريق أطلسي حلّ ليك فضاء المالك. اختار كلمة مرور: غادي تلقى فيه طلبات الحجز ديال المؤسسة ديالك، المداخيل، اليومية والآراء ديال الكليان.',
      button: 'اختيار كلمة المرور',
      note: 'هاد الرابط صالح لمدة 7 أيام. عندك سؤال؟ راسلنا فواتساب: 07 60 15 94 54.',
    },
  },
};

/** kind: 'verify' | 'reset' | 'invite' */
export async function sendAccountEmail(kind, { to, token, lang }) {
  const rtl = lang === 'ar';
  const copy = ACCOUNT_EMAILS[kind][rtl ? 'ar' : 'fr'];
  // The token sits after #, so it never reaches server logs
  // An owner's invitation then opens their owner space
  const href = `${siteUrl()}/#${ACCOUNT_EMAILS[kind].path}=${token}${kind === 'invite' ? '&next=owner' : ''}`;
  await send({
    to,
    subject: copy.subject,
    html: layout({ rtl, title: copy.subject, body: copy.body, button: copy.button, href, note: copy.note }),
    text: `${copy.body}\n\n${href}\n\n${copy.note}`,
  });
}

const GUEST_WARNING = {
  fr: { subject: 'Un message de l’équipe Atlassi', body: (name, message) => `Bonjour ${name},<br><br>${message}`, note: 'Une question ? Appelez ou écrivez sur WhatsApp au 07 60 15 94 54.' },
  ar: { subject: 'رسالة من فريق أطلسي', body: (name, message) => `السلام ${name}،<br><br>${message}`, note: 'عندك سؤال؟ اتصل أو راسلنا فواتساب: 07 60 15 94 54.' },
};

/** The team's message to a guest about their behaviour. Returns true when it was sent. */
export async function sendGuestWarning({ to, lang, name, message }) {
  const copy = GUEST_WARNING[lang === 'ar' ? 'ar' : 'fr'];
  if (!emailEnabled() || !to) return false;
  try {
    await send({
      to,
      subject: copy.subject,
      html: layout({ rtl: lang === 'ar', title: copy.subject, body: copy.body(escapeHtml(name), escapeHtml(message).replace(/\n/g, '<br>')), button: lang === 'ar' ? 'زيارة أطلسي' : 'Voir Atlassi', href: siteUrl(), note: copy.note }),
      text: `${copy.body(name, message).replace(/<br>/g, '\n')}\n\n${copy.note}`,
    });
    return true;
  } catch (err) {
    console.error('Guest warning email failed:', err.message);
    return false;
  }
}

const BOOKING_EMAILS = {
  CONFIRMED: {
    fr: { subject: 'Votre réservation est confirmée', body: (b) => `Bonne nouvelle : votre séjour à « ${b.title} » du ${b.from} au ${b.until} (${b.guests} pers.) est confirmé. Total : ${b.total} MAD, à régler directement avec l’équipe Atlassi.`, note: 'Une question ? Appelez ou écrivez sur WhatsApp au 07 60 15 94 54.' },
    ar: { subject: 'تم تأكيد حجزك', body: (b) => `خبر زوين: الإقامة ديالك ف« ${b.title} » من ${b.from} حتى ${b.until} (${b.guests} أشخاص) تأكدات. المجموع: ${b.total} درهم، كيتخلّص مباشرة مع فريق أطلسي.`, note: 'عندك سؤال؟ اتصل أو راسلنا فواتساب: 07 60 15 94 54.' },
  },
  DECLINED: {
    fr: { subject: 'Votre demande de réservation', body: (b) => `Désolé, « ${b.title} » n’est pas disponible du ${b.from} au ${b.until}. D’autres séjours vous attendent sur Atlassi.`, note: 'Appelez-nous au 07 60 15 94 54 : nous vous aidons à trouver une autre date ou un autre logement.' },
    ar: { subject: 'بخصوص طلب الحجز ديالك', body: (b) => `سمح لينا، « ${b.title} » ماشي متاح من ${b.from} حتى ${b.until}. كاينين إقامات أخرى فأطلسي.`, note: 'اتصل بنا على 07 60 15 94 54 ونعاونوك تلقى تاريخ أو سكن آخر.' },
  },
};

/** Tells a guest that the team confirmed or declined their stay. status: CONFIRMED | DECLINED */
export async function sendBookingEmail(status, { to, lang, ...details }) {
  const copy = BOOKING_EMAILS[status]?.[lang === 'ar' ? 'ar' : 'fr'];
  if (!copy || !emailEnabled() || !to) return;
  const safe = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, escapeHtml(v)]));
  try {
    await send({
      to,
      subject: copy.subject,
      html: layout({ rtl: lang === 'ar', title: copy.subject, body: copy.body(safe), button: lang === 'ar' ? 'زيارة أطلسي' : 'Voir Atlassi', href: siteUrl(), note: copy.note }),
      text: `${copy.body(details)}\n\n${copy.note}`,
    });
  } catch (err) {
    console.error('Booking email failed:', err.message);
  }
}

/** Tells the Atlassi team about new activity. Never breaks the visitor's request. */
export async function notifyTeam({ subject, rows, replyTo }) {
  const to = process.env.NOTIFY_EMAIL || process.env.GMAIL_USER;
  if (!emailEnabled() || !to) return;
  const filled = rows.filter(([, value]) => value !== null && value !== undefined && value !== '');
  const href = `${siteUrl()}${ADMIN_PATH}`;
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

const OWNER_BOOKING = {
  fr: {
    subjects: {
      NEW: 'Nouvelle demande de réservation',
      CONFIRMED: 'Réservation confirmée',
      DECLINED: 'Demande refusée',
      CANCELLED: 'Séjour annulé',
      PENDING: 'Réservation remise en attente',
    },
    intros: {
      NEW: (b) => `${b.guestName} demande à séjourner à «\u00a0${b.title}\u00a0».`,
      CONFIRMED: (b) => `L’équipe Atlassi a confirmé le séjour de ${b.guestName} à «\u00a0${b.title}\u00a0».`,
      DECLINED: (b) => `L’équipe Atlassi a refusé la demande de ${b.guestName} pour «\u00a0${b.title}\u00a0».`,
      CANCELLED: (b) => `Le séjour de ${b.guestName} à «\u00a0${b.title}\u00a0» a été annulé.`,
      PENDING: (b) => `La demande de ${b.guestName} pour «\u00a0${b.title}\u00a0» est de nouveau en attente.`,
    },
    labels: ['Arrivée', 'Départ', 'Nuits', 'Personnes', 'Total', 'Téléphone', 'E-mail', 'Message'],
    button: 'Ouvrir mon espace propriétaire',
    notes: {
      NEW: 'Ouvrez vos réservations sur Atlassi pour confirmer ou refuser. Le client reçoit la réponse par e-mail et les dates confirmées se ferment sur le site.',
      OTHER: 'Rien à faire de votre côté : le client a déjà été prévenu par e-mail.',
    },
  },
  ar: {
    subjects: {
      NEW: 'طلب حجز جديد',
      CONFIRMED: 'حجز تأكد',
      DECLINED: 'طلب حجز مرفوض',
      CANCELLED: 'إقامة تلغات',
      PENDING: 'حجز رجع للانتظار',
    },
    intros: {
      NEW: (b) => `${b.guestName} طلب يبقى ف«\u00a0${b.title}\u00a0».`,
      CONFIRMED: (b) => `فريق أطلسي أكّد الإقامة ديال ${b.guestName} ف«\u00a0${b.title}\u00a0».`,
      DECLINED: (b) => `فريق أطلسي رفض الطلب ديال ${b.guestName} ف«\u00a0${b.title}\u00a0».`,
      CANCELLED: (b) => `الإقامة ديال ${b.guestName} ف«\u00a0${b.title}\u00a0» تلغات.`,
      PENDING: (b) => `الطلب ديال ${b.guestName} ف«\u00a0${b.title}\u00a0» رجع للانتظار.`,
    },
    labels: ['الوصول', 'المغادرة', 'الليالي', 'الأشخاص', 'المجموع', 'الهاتف', 'الإيمايل', 'رسالة'],
    button: 'دخل لفضاء المالك',
    notes: {
      NEW: 'دخل للحجوزات ديالك ف أطلسي باش تأكد ولا ترفض. الكليان كيتوصل بالجواب فالإيمايل، والتواريخ المؤكدة كتتسد فالسيت.',
      OTHER: 'ماكاين ما دير من جهتك: الكليان ديجا تبلّغ فالإيمايل.',
    },
  },
};

/**
 * Tells the owner of a stay about a booking on their own place.
 * kind: NEW (a guest just asked) | CONFIRMED | DECLINED | CANCELLED | PENDING (the team answered).
 * Never breaks the request that triggered it: a failure here is only logged.
 */
export async function sendOwnerBookingEmail({ to, lang, kind = 'NEW', ...details }) {
  if (!emailEnabled() || !to) return;
  const copy = OWNER_BOOKING[lang === 'ar' ? 'ar' : 'fr'];
  const intro = copy.intros[kind];
  if (!intro) return;
  const safe = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, escapeHtml(v)]));
  const values = [safe.from, safe.until, safe.nights, safe.guests, `${safe.total} MAD`, safe.guestPhone, safe.guestEmail, safe.message];
  const rows = copy.labels
    .map((label, i) => [label, values[i]])
    .filter(([, value]) => value !== null && value !== undefined && value !== '' && value !== 'null' && value !== 'undefined');
  const subject = `${copy.subjects[kind]} : ${details.title || ''}`.replace(/[\r\n]+/g, ' ').trim();
  try {
    await send({
      to,
      subject,
      ...(kind === 'NEW' && details.guestEmail ? { replyTo: details.guestEmail } : {}),
      html: layout({
        rtl: lang === 'ar',
        title: escapeHtml(copy.subjects[kind]),
        body: `<p style="margin:0 0 16px">${intro(safe)}</p>` + rows
          .map(([label, value]) => `<p style="margin:0 0 10px"><strong style="color:#10211f">${escapeHtml(label)}</strong><br>${String(value).replace(/\n/g, '<br>')}</p>`)
          .join(''),
        button: copy.button,
        href: `${siteUrl()}/espace-proprietaire#bookings`,
        note: kind === 'NEW' ? copy.notes.NEW : copy.notes.OTHER,
      }),
      text: `${intro(details)}\n\n${rows.map(([label, value]) => `${label} : ${value}`).join('\n')}\n\n${siteUrl()}/espace-proprietaire#bookings`,
    });
  } catch (err) {
    console.error('Owner booking email failed:', err.message);
  }
}
