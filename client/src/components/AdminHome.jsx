import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { CapsuleChart, Hero, Segments, ShareBar, StatusSplit, TickMeter, WeekAgenda } from './dash/Dash';
import { Roll } from './dash/Intro';
import { adminLocale, cash, tr, trn } from '../lib/adminText';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const month = (ym, style) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString(adminLocale(), { timeZone: 'UTC', month: style, ...(style === 'long' && { year: 'numeric' }) });
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
const MONTHS = [3, 6, 12];
const STATUS = [['CONFIRMED', 'Confirmées'], ['PENDING', 'En attente'], ['DECLINED', 'Refusées'], ['CANCELLED', 'Annulées']];
const words = () => ({ agenda: tr('Agenda de la semaine'), weekBefore: tr('Semaine précédente'), weekAfter: tr('Semaine suivante'), empty: tr('Aucune arrivée ni départ ce jour.'), arrives: tr('Arrivée'), leaves: tr('Départ') });

/** The first page of /admin: what waits for the team, the week, and confirmed stays month by month */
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

  const confirmed = useMemo(() => (bookings || []).filter((b) => b.status === 'CONFIRMED'), [bookings]);
  const view = useMemo(() => {
    const [y, m] = today().split('-').map(Number);
    const rows = Array.from({ length: span }, (_, i) => new Date(Date.UTC(y, m - span + i, 1)).toISOString().slice(0, 7)).map((key) => ({ key, value: 0, stays: 0 }));
    const places = new Map();
    for (const b of confirmed) {
      const row = rows.find((r) => r.key === String(b.checkIn).slice(0, 7));
      if (!row) continue;
      row.value += Number(b.total) || 0;
      row.stays += 1;
      const title = b.listing?.title || '';
      places.set(title, (places.get(title) || 0) + (Number(b.total) || 0));
    }
    return {
      rows,
      total: rows.reduce((s, r) => s + r.value, 0),
      stays: rows.reduce((s, r) => s + r.stays, 0),
      places: [...places].sort((a, b) => b[1] - a[1]).slice(0, 5)
    };
  }, [confirmed, span]);

  const pending = stats?.pendingBookings || 0;
  const todo = !stats ? [] : [
    [stats.newHappyNights, 'happy', tr('demande Happy Night à appeler'), tr('demandes Happy Night à appeler')],
    [stats.pendingListings, 'listings', tr('annonce à valider'), tr('annonces à valider')],
    [stats.unreadContacts, 'contacts', tr('message non lu'), tr('messages non lus')],
    [stats.pendingOffers, 'offers', tr('offre en attente'), tr('offres en attente')],
    [stats.activeRequests, 'requests', tr('recherche de bien active'), tr('recherches de biens actives')]
  ].filter(([n]) => n > 0);
  const best = view.places[0]?.[1] || 1;

  return (
    <div className="dx-rise grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_22rem] xl:grid-rows-[auto_1fr] gap-5 xl:gap-x-7">
      <Hero
        title={!stats ? tr('Chargement…') : pending ? (pending > 1 ? tr('{0} réservations attendent votre réponse', pending) : tr('Une réservation attend votre réponse')) : tr('Toutes les réservations ont une réponse')}
        text={pending ? tr('Appelez le client, puis confirmez ou refusez.') : tr('Les nouvelles demandes apparaîtront ici.')}
        action={{ label: tr('Voir les réservations'), onClick: () => onOpen('bookings') }}
        chips={stats && [[tr('Séjours confirmés'), view.stays], [tr('Membres inscrits'), stats.totalUsers]]}
      />

      <aside className="xl:row-span-2 xl:col-start-2 xl:row-start-1 flex flex-col gap-6">
        <WeekAgenda stays={confirmed} locale={adminLocale()} words={words()} placeOf={(b) => [b.listing?.title, b.unit?.name].filter(Boolean).join(' · ')} />
        <section>
          <h2 className="text-xl font-display font-medium mb-3">{tr('À faire')}</h2>
          {todo.length === 0
            ? <p className="dx-card px-4 py-3.5 text-sm text-[#4a5f5c]">{stats ? tr('Rien d’autre en attente.') : tr('Chargement…')}</p>
            : (
              <ul className="flex flex-col gap-2">
                {todo.map(([n, tab, one, many]) => (
                  <li key={tab}>
                    <button type="button" onClick={() => onOpen(tab)} className="dx-card w-full min-h-14 px-4 flex items-center gap-3 text-start text-sm cursor-pointer hover:!border-[#0d3d45]">
                      <span className="dx-count" data-alert="true">{n}</span><span className="flex-1 font-medium">{n > 1 ? many : one}</span><ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </section>
      </aside>

      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-5 content-start min-w-0">
        <section className="dx-card p-5 sm:p-6 md:col-span-2 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-semibold">{tr('Séjours confirmés')}</h2>
              <p className="text-3xl sm:text-4xl font-display font-medium tabular-nums mt-1">{bookings ? <Roll key={span}>{cash(view.total)}</Roll> : '…'}</p>
              <p className="text-xs text-[#4a5f5c] mt-1">{trn('séjour', view.stays)} · {tr('compté à la date d’arrivée')}</p>
            </div>
            <Segments label={tr('Période')} value={span} onChange={setSpan} options={MONTHS.map((n) => [n, n === 12 ? tr('1 an') : tr('{0} mois', n)])} />
          </div>
          {error && <p role="alert" className="text-sm">{tr('Impossible de charger les réservations. Actualisez la page.')}</p>}
          {!bookings && !error && <RefreshCw className="w-5 h-5 animate-spin my-16 mx-auto" aria-label={tr('Chargement')} />}
          {bookings && <CapsuleChart key={span} rows={view.rows.map((r) => ({ ...r, tick: adminLocale().startsWith('ar') ? Number(r.key.slice(5)) : month(r.key, 'narrow').toUpperCase(), title: month(r.key, 'long'), text: `${cash(r.value)} · ${trn('séjour', r.stays)}` }))} label={tr('Séjours confirmés par mois, en dirhams')} />}
        </section>

        <StatusSplit title={tr('Réservations par statut')} parts={STATUS.map(([key, label]) => ({ key, label: tr(label), value: (bookings || []).filter((b) => b.status === key).length }))} />
        <TickMeter label={tr('Annonces en ligne')} pct={stats?.totalListings ? (stats.publishedListings / stats.totalListings) * 100 : 0} value={stats?.publishedListings ?? '…'} hint={stats && tr('sur {0} au total', stats.totalListings)} />
        <section className="dx-card p-5 md:col-span-2">
          <h2 className="font-semibold mb-4">{tr('Par établissement')}</h2>
          {view.places.length === 0
            ? <p className="text-sm text-[#4a5f5c]">{tr('Aucun séjour confirmé sur cette période.')}</p>
            : <div className="flex flex-col gap-4">{view.places.map(([title, sum]) => <ShareBar key={title} label={title || tr('Bien supprimé')} value={cash(sum)} share={sum / best} />)}</div>}
        </section>
      </div>
    </div>
  );
}
