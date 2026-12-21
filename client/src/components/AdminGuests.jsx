import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Ban, Mail, Phone, RefreshCw, Search, Send, ShieldCheck, Star } from 'lucide-react';
import { adminLocale, tr, trn } from '../lib/adminText';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const API = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;
const PROBLEM = {
  DIRTY: 'Logement laissé sale', NOISE: 'Bruit ou fête', DAMAGE: 'Dégâts', RULES: 'Règles non respectées',
  EXTRA_GUESTS: 'Plus de personnes que prévu', RUDE: 'Impoli', LATE_CHECKOUT: 'Départ en retard'
};
const FIELD = 'w-full px-3 py-2 min-h-11 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl text-sm';

const Stars = ({ value }) => (
  <span className="inline-flex" aria-label={`${value}/5`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-3.5 h-3.5 ${n <= value ? 'fill-[#f2b544] text-[#e0a030]' : 'text-stone-300'}`} aria-hidden="true" />)}
  </span>
);
const date = (iso) => (iso ? new Date(iso).toLocaleDateString(adminLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** The guests owners reviewed, the worst first: what owners said, and a warning or a block */
export function GuestsTab({ token }) {
  const [list, setList] = useState(null);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const call = useCallback(async (path, method = 'GET', body) => {
    const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(tr(j.error) || tr('Échec. Réessayez.'));
    return j.data;
  }, [token]);
  const load = useCallback(() => call(`/admin/guests${all ? '?all=1' : ''}`).then(setList).catch((e) => setError(e.message)), [call, all]);
  useEffect(() => {
    let live = true;
    call(`/admin/guests${all ? '?all=1' : ''}`).then((d) => live && setList(d)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [call, all]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (list || []).filter((g) => !needle || [g.name, g.email, g.phone].some((v) => String(v || '').toLowerCase().includes(needle)));
  }, [list, q]);

  if (!list) return error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : <div className="flex justify-center py-16"><RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" aria-hidden="true" /></div>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[#3f5552] max-w-2xl">{tr('Après chaque séjour, le propriétaire note son client. Les propriétaires voient la note d’un client quand il leur demande une réservation ; seule l’équipe lit les commentaires.')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex-1 min-w-52 max-w-sm">
          <span className="sr-only">{tr('Chercher un client')}</span>
          <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-stone-500" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Chercher un client')} className={`${FIELD} ps-9`} />
        </label>
        <div className="dx-seg" role="group">
          <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>{tr('Clients notés')}</button>
          <button type="button" aria-pressed={all} onClick={() => setAll(true)}>{tr('Tous les comptes')}</button>
        </div>
      </div>
      {shown.length === 0 && <div className="dx-card p-10 text-center text-sm text-[#4a5f5c]">{tr('Aucun client noté pour le moment.')}</div>}
      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((g) => <GuestCard key={g.id} guest={g} call={call} onChanged={load} />)}
      </div>
    </div>
  );
}

function GuestCard({ guest: g, call, onChanged }) {
  const [mode, setMode] = useState(''); // 'warn' | 'block'
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const bad = g.score && (g.score.average < 3 || g.score.low > 0);

  const run = async (path, method, body, done) => {
    setBusy(true);
    setNote('');
    try {
      const data = await call(path, method, body);
      setNote(done(data));
      setMode('');
      setText('');
      onChanged();
    } catch (e) {
      setNote(e.message);
    }
    setBusy(false);
  };

  return (
    <article className={`dx-card p-5 flex flex-col gap-3 ${g.blockedAt ? 'ring-2 ring-rose-300' : ''}`}>
      <div className="flex flex-wrap items-start gap-3">
        <span className={`w-11 h-11 rounded-full grid place-items-center font-bold text-white shrink-0 ${g.blockedAt ? 'bg-rose-700' : bad ? 'bg-[#c2412a]' : 'bg-[#0d3d45]'}`}>{g.name?.[0]?.toUpperCase() || '?'}</span>
        <div className="flex-1 min-w-0">
          <strong className="block truncate">{g.name}</strong>
          <span className="flex flex-wrap gap-x-3 text-xs text-[#4a5f5c]">
            <a href={`mailto:${g.email}`} dir="ltr" className="inline-flex items-center gap-1 hover:underline"><Mail className="w-3.5 h-3.5" aria-hidden="true" />{g.email}</a>
            {g.phone && <a href={`tel:${g.phone}`} dir="ltr" className="inline-flex items-center gap-1 hover:underline"><Phone className="w-3.5 h-3.5" aria-hidden="true" />{g.phone}</a>}
          </span>
        </div>
        {g.score && (
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${bad ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'}`}>
            ★ {g.score.average.toLocaleString(adminLocale())} · {trn('avis', g.score.count)}
          </span>
        )}
      </div>

      {g.blockedAt && (
        <p className="p-3 rounded-xl bg-rose-50 text-rose-900 text-sm flex gap-2"><Ban className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" /><span><strong>{tr('Bloqué le {0}', date(g.blockedAt))}</strong>{g.blockNote && ` · ${g.blockNote}`}<span className="block text-xs mt-0.5">{tr('Ce client ne peut plus envoyer de demande de réservation.')}</span></span></p>
      )}

      {g.reviews.map((r) => (
        <div key={r.id} className="rounded-xl border border-[#e3ebea] p-3 text-sm flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4a5f5c]">
            <Stars value={r.rating} />
            <span>{tr('par {0}', r.by)} · {r.place}{r.room ? ` · ${r.room}` : ''}</span>
            {r.checkIn && <span>{date(r.checkIn)} → {date(r.checkOut)}</span>}
          </div>
          {r.problems.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {r.problems.map((p) => <span key={p} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 text-xs"><AlertTriangle className="w-3 h-3" aria-hidden="true" />{tr(PROBLEM[p] || p)}</span>)}
            </div>
          )}
          {r.comment && <p dir="auto" className="text-[#10211f] whitespace-pre-line">{r.comment}</p>}
        </div>
      ))}

      {g.warnings.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold min-h-8">{tr('Messages envoyés ({0})', g.warnings.length)}</summary>
          {g.warnings.map((w) => (
            <p key={w.id} dir="auto" className="mt-2 p-3 rounded-xl bg-[#eef5f4] whitespace-pre-line">
              <span className="block text-xs text-[#4a5f5c] mb-1">{date(w.createdAt)} · {w.seenAt ? tr('Lu le {0}', date(w.seenAt)) : tr('Pas encore lu')}</span>
              {w.message}
            </p>
          ))}
        </details>
      )}

      {mode === 'warn' && (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(`/admin/users/${g.id}/warn`, 'POST', { message: text }, (d) => (d.emailed ? tr('Message envoyé par e-mail et affiché sur le site.') : tr('Message affiché sur le site (e-mail non envoyé).'))); }}>
          <label className="text-xs font-semibold">{tr('Votre message au client')}
            <textarea required minLength={5} maxLength={1500} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Ex. : Un propriétaire nous a signalé du bruit la nuit. Merci de respecter le calme et les règles de la maison.')} className={`${FIELD} mt-1 font-normal`} />
          </label>
          <p className="text-xs text-[#4a5f5c]">{tr('Envoyé par e-mail, et affiché sur le site à sa prochaine visite.')}</p>
          <div className="flex gap-2"><button type="submit" disabled={busy} className="dx-btn"><Send className="w-4 h-4" aria-hidden="true" />{tr('Envoyer')}</button><button type="button" onClick={() => setMode('')} className="dx-btn-soft">{tr('Annuler')}</button></div>
        </form>
      )}
      {mode === 'block' && (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(`/admin/users/${g.id}/block`, 'PATCH', { blocked: true, note: text }, () => tr('Client bloqué.')); }}>
          <label className="text-xs font-semibold">{tr('Raison (pour l’équipe seulement)')}
            <input maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={`${FIELD} mt-1 font-normal`} />
          </label>
          <p className="text-xs text-[#4a5f5c]">{tr('Il pourra toujours se connecter, mais plus réserver. Vous pouvez le débloquer à tout moment.')}</p>
          <div className="flex gap-2"><button type="submit" disabled={busy} className="dx-btn-danger"><Ban className="w-4 h-4" aria-hidden="true" />{tr('Bloquer')}</button><button type="button" onClick={() => setMode('')} className="dx-btn-soft">{tr('Annuler')}</button></div>
        </form>
      )}
      {!mode && (
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => { setMode('warn'); setText(''); }} className="dx-btn-soft"><Send className="w-4 h-4" aria-hidden="true" />{tr('Envoyer un avertissement')}</button>
          {g.blockedAt
            ? <button type="button" disabled={busy} onClick={() => run(`/admin/users/${g.id}/block`, 'PATCH', { blocked: false }, () => tr('Client débloqué.'))} className="dx-btn-soft"><ShieldCheck className="w-4 h-4" aria-hidden="true" />{tr('Débloquer')}</button>
            : <button type="button" onClick={() => { setMode('block'); setText(''); }} className="dx-btn-danger"><Ban className="w-4 h-4" aria-hidden="true" />{tr('Bloquer les réservations')}</button>}
        </div>
      )}
      {note && <p role="status" className="text-xs font-semibold text-[#0d3d45]">{note}</p>}
    </article>
  );
}
