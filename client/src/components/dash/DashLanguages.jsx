import { useLanguage } from '../../lib/i18n';

const LANGUAGES = [['ar', 'العربية'], ['fr', 'Français'], ['en', 'English']];

/** Arabic, French and English: the three languages of the admin page and the owners' page */
export function DashLanguages() {
  const { lang, setLang } = useLanguage();
  return (
    <div className="dx-seg" role="group" aria-label="اللغة / Langue / Language">
      {LANGUAGES.map(([id, name]) => <button key={id} type="button" lang={id} aria-pressed={lang === id} onClick={() => setLang(id)}>{name}</button>)}
    </div>
  );
}
