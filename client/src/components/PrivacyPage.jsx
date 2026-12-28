import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';
import { Logo } from './Logo';

export const PRIVACY_PATH = '/confidentialite';

// Keep this in step with what the site really stores and with the services it uses
const TEXT = {
  fr: {
    title: 'Politique de confidentialité',
    updated: 'Mise à jour : 28 décembre 2026',
    back: 'Retour au site',
    intro: 'Atlassi (www.atlassii.com) est une agence immobilière à Laâyoune, au Maroc. Cette page explique quelles informations nous gardons, pourquoi, et comment les faire supprimer.',
    sections: [
      ['Ce que nous gardons', [
        'Votre compte : nom, adresse e-mail et numéro de téléphone si vous le donnez. Votre mot de passe est enregistré sous une forme illisible.',
        'Vos demandes : réservations (dates, nombre de personnes, téléphone, message), offres, recherches, annonces, favoris et avis.',
      ]],
      ['Connexion avec Google', [
        'Si vous choisissez « Continuer avec Google », Google nous transmet votre nom, votre adresse e-mail et un identifiant de compte.',
        'Ces informations servent seulement à créer votre compte et à vous connecter. Nous n’avons pas accès à vos e-mails, vos contacts, vos fichiers ni votre mot de passe Google.',
      ]],
      ['Pourquoi', [
        'Pour ouvrir votre compte, traiter vos réservations et vos demandes, vous répondre par téléphone ou par e-mail, et protéger le site.',
        'Nous ne vendons pas vos informations.',
      ]],
      ['Qui peut les voir', [
        'L’équipe Atlassi.',
        'Le propriétaire du logement que vous réservez, ou du bien pour lequel vous faites une offre : votre nom, vos coordonnées et les détails de la demande.',
        'Tout le monde, pour les avis que vous publiez : votre nom peut apparaître avec l’avis.',
        'Les services techniques qui font fonctionner le site : hébergement, base de données et envoi des e-mails. Ils peuvent se trouver hors du Maroc.',
      ]],
      ['Sur votre appareil', [
        'Le site enregistre dans votre navigateur votre langue, vos favoris, votre dernière visite et votre connexion, qui dure 30 jours au maximum.',
        'Pour vérifier votre numéro à l’inscription ou avant une réservation, nous pouvons le transmettre à WhatsApp (Meta), qui vous remet un code.',
        'Les polices de Google, les cartes OpenStreetMap et les vidéos Instagram, TikTok ou autres sont chargées depuis ces services, qui suivent leurs propres règles.',
      ]],
      ['Combien de temps', [
        'Nous gardons vos informations tant que votre compte existe ou qu’une demande est en cours, puis si la loi l’exige.',
      ]],
      ['Vos droits', [
        'Vous pouvez demander à voir, corriger ou supprimer vos informations, comme le prévoit la loi marocaine 09-08. Écrivez-nous sur WhatsApp ou appelez-nous :',
      ]],
    ],
  },
  ar: {
    title: 'سياسة الخصوصية',
    updated: 'آخر تحديث: 28 دجنبر 2026',
    back: 'العودة إلى الموقع',
    intro: 'أطلسي (www.atlassii.com) وكالة عقارية في العيون بالمغرب. توضح هذه الصفحة المعلومات التي نحتفظ بها، ولماذا، وكيف تطلب حذفها.',
    sections: [
      ['ما نحتفظ به', [
        'حسابك: الاسم والبريد الإلكتروني ورقم الهاتف إذا قدمته. تُحفظ كلمة المرور بشكل غير قابل للقراءة.',
        'طلباتك: الحجوزات (التواريخ وعدد الأشخاص والهاتف والرسالة) والعروض وطلبات البحث والإعلانات والمفضلة والتقييمات.',
      ]],
      ['الدخول عبر Google', [
        'إذا اخترت «المتابعة باستخدام Google»، يرسل لنا Google اسمك وبريدك الإلكتروني ومعرّف حسابك.',
        'نستعمل هذه المعلومات فقط لإنشاء حسابك وتسجيل دخولك. لا يمكننا الاطلاع على رسائلك أو جهات اتصالك أو ملفاتك أو كلمة مرور Google.',
      ]],
      ['لماذا', [
        'لفتح حسابك ومعالجة حجوزاتك وطلباتك والرد عليك بالهاتف أو البريد وحماية الموقع.',
        'لا نبيع معلوماتك.',
      ]],
      ['من يمكنه رؤيتها', [
        'فريق أطلسي.',
        'مالك السكن الذي تحجزه أو العقار الذي تقدم له عرضاً: اسمك ومعلومات الاتصال بك وتفاصيل الطلب.',
        'الجميع، بالنسبة للتقييمات التي تنشرها: قد يظهر اسمك مع التقييم.',
        'الخدمات التقنية التي تشغّل الموقع: الاستضافة وقاعدة البيانات وإرسال البريد. قد توجد خارج المغرب.',
      ]],
      ['على جهازك', [
        'يحفظ الموقع في متصفحك لغتك ومفضلتك وآخر زيارة لك وتسجيل دخولك الذي يدوم 30 يوماً كحد أقصى.',
        'للتحقق من رقم هاتفك عند التسجيل أو قبل الحجز، قد نرسله إلى واتساب (Meta) الذي يسلّمك رمزاً.',
        'تُحمَّل خطوط Google وخرائط OpenStreetMap ومقاطع Instagram وTikTok وغيرها من هذه الخدمات، ولها قواعدها الخاصة.',
      ]],
      ['مدة الاحتفاظ', [
        'نحتفظ بمعلوماتك ما دام حسابك موجوداً أو طلبك قائماً، وبعد ذلك إذا كان القانون يفرض ذلك.',
      ]],
      ['حقوقك', [
        'يمكنك طلب الاطلاع على معلوماتك أو تصحيحها أو حذفها وفق القانون المغربي 09-08. راسلنا على واتساب أو اتصل بنا:',
      ]],
    ],
  },
};

export function PrivacyPage() {
  const { lang } = useLanguage();
  const text = TEXT[lang === 'ar' ? 'ar' : 'fr'];
  return (
    <div className="min-h-screen bg-[#fbfcfc] text-ink">
      <header className="border-b border-line bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <a href="/" aria-label="Atlassi"><Logo /></a>
          <LanguageToggle variant="compact" />
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <a href="/" className="inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-brand hover:underline">
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />{text.back}
        </a>
        <h1 className="mt-3 text-3xl font-display font-semibold text-brand">{text.title}</h1>
        <p className="mt-2 text-sm text-muted">{text.updated}</p>
        <p className="mt-6 leading-relaxed">{text.intro}</p>
        {text.sections.map(([title, lines]) => (
          <section key={title} className="mt-8">
            <h2 className="text-xl font-display font-semibold text-brand">{title}</h2>
            {lines.map((line) => <p key={line} className="mt-3 leading-relaxed">{line}</p>)}
          </section>
        ))}
        <p className="mt-3"><a href="https://wa.me/212760159454" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline" dir="ltr">07 60 15 94 54</a></p>
      </main>
    </div>
  );
}
