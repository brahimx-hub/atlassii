import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { Belt, StitchChart, StitchedBar, Tray } from './dash/Leather';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const mad = (n) => `${new Intl.NumberFormat('fr-FR').format(n || 0)} MAD`;
const short = (n) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const month = (ym, style) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', month: style, ...(style === 'long' && { year: 'numeric' }) });
const dayMonth = (iso) => new Date(iso).toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

/** The first page of /admin: confirmed stays month by month, what waits for the team, and who arrives next */
export function AdminHome({ token, stats, onOpen }) {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState(false);
  const [span, setSpan] = useState(12);

  useEffect(() => {
    let open = true;
    fetch(`${API}/admin/bookings`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((j) => open && setBookings(j.data || []))
      .catch(() => open && setError(true));
    return () => { open = false; };
  }, [token]);

  const view = useMemo(() => {
    const now = today();
    const [y, m] = now.split('-').map(Number);
    const rows = Array.from({ length: span }, (_, i) => new Date(Date.UTC(y, m - span + i, 1)).toISOString().slice(0, 7)).map((key) => ({ key, value: 0, stays: 0 }));
    const places = new Map();
    const arrivals = [];
    for (const b of bookings || []) {
      if (b.status !== 'CONFIRMED') continue;
      const from = String(b.checkIn).slice(0, 10);
      if (from >= now) arrivals.push(b);
      const row = rows.find((r) => r.key === from.slice(0, 7));
      if (!row) continue;
      row.value += Number(b.total) || 0;
      row.stays += 1;
      const title = b.listing?.title || 'Bien supprimé';
      places.set(title, (places.get(title) || 0) + (Number(b.total) || 0));
    }
    return {
      rows: rows.map((r) => ({ ...r, tick: month(r.key, 'narrow').toUpperCase(), title: month(r.key, 'long'), text: `${mad(r.value)} · ${plural(r.stays, 'séjour', 'séjours')}` })),
      total: rows.reduce((s, r) => s + r.value, 0),
      stays: rows.reduce((s, r) => s + r.stays, 0),
      places: [...places].sort((a, b) => b[1] - a[1]).slice(0, 5),
      arrivals: arrivals.sort((a, b) => new Date(a.checkIn) - new Date(b.checkIn)).slice(0, 5)
    };
  }, [bookings, span]);

  const todo = !stats ? [] : [
    [stats.pendingBookings, 'bookings', 'réservation à confirmer', 'réservations à confirmer'],
    [stats.pendingListings, 'listings', 'annonce à valider', 'annonces à valider'],
    [stats.unreadContacts, 'contacts', 'message non lu', 'messages non lus'],
    [stats.pendingOffers, 'offers', 'offre en attente', 'offres en attente'],
    [stats.activeRequests, 'requests', 'recherche de bien active', 'recherches de biens actives']
  ].filter(([n]) => n > 0);
  const best = view.places[0]?.[1] || 1;

  return (
    <div className="flex flex-col gap-5" dir="ltr">
      <div className="grid xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] gap-5">
        <section className="lx-tan lx-stitch rounded-2xl p-5 sm:p-6 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3 relative z-10">
            <div>
              <h2 className="text-sm text-[#f7e4cd]">Séjours confirmés</h2>
              <p className="text-3xl sm:text-4xl font-display font-semibold tabular-nums mt-1">{bookings ? mad(view.total) : '…'}</p>
              <p className="text-xs text-[#f7e4cd] mt-1.5">{plural(view.stays, 'séjour', 'séjours')} · compté à la date d’arrivée</p>
            </div>
            <Tray label="Période" value={span} onChange={setSpan} options={[[3, '3 mois'], [6, '6 mois'], [12, '1 an']]} />
          </div>
          {error && <p role="alert" className="text-sm">Impossible de charger les réservations. Actualisez la page.</p>}
          {!bookings && !error && <RefreshCw className="w-5 h-5 animate-spin my-16 mx-auto" aria-label="Chargement" />}
          {bookings && <StitchChart key={span} rows={view.rows} axis={short} label="Séjours confirmés par mois, en dirhams" />}
        </section>

        <section className="lx-card p-5">
          <h2 className="font-semibold mb-2">À faire</h2>
          {todo.length === 0
            ? <p className="text-sm text-[#65574b]">{stats ? 'Rien en attente. Tout est à jour.' : 'Chargement…'}</p>
            : (
              <ul className="-mx-2">
                {todo.map(([n, tab, one, many]) => (
                  <li key={tab} className="border-t border-[#e9e0d4] first:border-0">
                    <button type="button" onClick={() => onOpen(tab)} className="w-full min-h-12 px-2 flex items-center gap-3 rounded-lg hover:bg-[#f1e9de] text-start text-sm cursor-pointer">
                      <span className="lx-count" data-alert={tab === 'bookings'}>{n}</span>
                      <span className="flex-1 font-medium">{n > 1 ? many : one}</span>
                      <ChevronRight className="w-4 h-4 text-[#8c7868]" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </section>
      </div>

      {stats?.totalListings > 0 && (
        <Belt label="Annonces en ligne" pct={(stats.publishedListings / stats.totalListings) * 100} value={`${stats.publishedListings} sur ${stats.totalListings}`} hint={plural(stats.totalUsers, 'membre inscrit', 'membres inscrits')} />
      )}

      <div className="grid md:grid-cols-2 gap-5">
        <section className="lx-card p-5">
          <h2 className="font-semibold mb-3">Prochaines arrivées</h2>
          {view.arrivals.length === 0
            ? <p className="text-sm text-[#65574b]">Aucune arrivée confirmée.</p>
            : (
              <ul className="divide-y divide-[#e9e0d4]">
                {view.arrivals.map((b) => (
                  <li key={b.id} className="py-2.5 flex items-center gap-3 text-sm">
                    <span className="lx-tan w-9 h-9 shrink-0 rounded-full grid place-items-center font-semibold" aria-hidden="true">{b.guest?.name?.[0]?.toUpperCase() || '?'}</span>
                    <span className="flex-1 min-w-0"><strong className="block truncate">{b.guest?.name || 'Client'}</strong><span className="block truncate text-xs text-[#65574b]">{b.listing?.title}{b.unit ? ` · ${b.unit.name}` : ''}</span></span>
                    <span className="shrink-0 font-semibold text-[#8c4824]">{dayMonth(b.checkIn)}</span>
                  </li>
                ))}
              </ul>
            )}
        </section>
        <section className="lx-card p-5">
          <h2 className="font-semibold mb-3">Par établissement</h2>
          {view.places.length === 0
            ? <p className="text-sm text-[#65574b]">Aucun séjour confirmé sur cette période.</p>
            : <div className="flex flex-col gap-4">{view.places.map(([title, sum]) => <StitchedBar key={title} label={title} value={mad(sum)} share={sum / best} />)}</div>}
        </section>
      </div>
    </div>
  );
}
