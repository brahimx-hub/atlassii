import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Pencil,
  Building2,
  ClipboardList,
  MessageSquareQuote,
  Mail,
  Users,
  Check,
  X,
  Star,
  Phone,
  Copy,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Lock,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Inbox,
  UserCheck,
  AlertCircle,
  FilePlus2,
  CalendarCheck,
  CalendarDays,
  UserX,
  KeyRound,
  PartyPopper,
  Loader2,
  Bell,
  Home,
  LayoutDashboard,
  Plus
} from 'lucide-react';
import { DashShell } from './dash/Dash';
import { DashLanguages } from './dash/DashLanguages';
import { AdminHome } from './AdminHome';
import { CalendarBoard } from './board/CalendarBoard';
import { GuestsTab } from './AdminGuests';
import { HappyNightsTab } from './AdminHappyNights';
import { Logo } from './Logo';
import { PublishTab } from './PublishTab';
import { StayEditor } from './AdminStay';
import { ADMIN_PATH } from '../../../shared/adminPath.js';
import { ListingEditor } from './AdminListingEdit';
import { SableRougeUpdate, needsSableRougeUpdate } from './SableRougeUpdate';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { useLanguage } from '../lib/i18n';
import { adminLocale, cash, tr, trn } from '../lib/adminText';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const API = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;

/* ─── Helpers ─────────────────────────────────────────── */
const fmt = (n) =>
  n == null ? '—' : n === 0 ? tr('Prix sur demande') : cash(n);

const relDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const diff = Math.round((Date.now() - d) / 86400000);
  if (diff === 0) return tr('Aujourd\'hui');
  if (diff === 1) return tr('Hier');
  return tr('Il y a {0} j', diff);
};

/* ─── Editorial Status Badge ─────────────────────────────────── */
const Badge = ({ label, variant = 'neutral', icon: Icon }) => {
  const variants = {
    green: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    red: 'bg-rose-50 text-rose-800 border-rose-200/80',
    amber: 'bg-amber-50 text-amber-900 border-amber-200/80',
    blue: 'bg-sky-50 text-sky-800 border-sky-200/80',
    purple: 'bg-purple-50 text-purple-900 border-purple-200/80',
    terracotta: 'bg-[#fbeeeb] text-[#c2412a] border-[#f0cdc6]',
    neutral: 'bg-[#edf3f2] text-[#4a5f5c] border-[#cfdcdb]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase border transition-colors ${
        variants[variant] || variants.neutral
      }`}
    >
      {Icon && <Icon className="w-3 h-3 flex-shrink-0" />}
      {label}
    </span>
  );
};

const statusBadge = (status) => {
  const map = {
    PUBLISHED: [tr('Publié'), 'green', CheckCircle2],
    PENDING: [tr('En attente'), 'amber', RefreshCw],
    UNPUBLISHED: [tr('Retiré'), 'red', X],
    SOLD: [tr('Vendu'), 'purple', CheckCircle2],
    ACTIVE: [tr('Actif'), 'green', Sparkles],
    CLOSED: [tr('Fermé'), 'red', X],
    ACCEPTED: [tr('Accepté'), 'green', CheckCircle2],
    REJECTED: [tr('Refusé'), 'red', X],
    READ: [tr('Lu'), 'blue', CheckCircle2],
    UNREAD: [tr('Non lu'), 'amber', AlertCircle],
    CONFIRMED: [tr('Confirmée'), 'green', CheckCircle2],
    DECLINED: [tr('Refusée'), 'red', X],
    CANCELLED: [tr('Annulée'), 'neutral', X],
  };
  const [label, variant, Icon] = map[status] || [status, 'neutral', null];
  return <Badge label={label} variant={variant} icon={Icon} />;
};

/* ─── Confidential Contact Pill ───────────────────────── */
const ContactPill = ({ icon: Icon, value, href, label }) => {
  const [copied, setCopied] = useState(false);
  if (!value) return null;

  const handleCopy = (e) => {
    if (!href) {
      e.preventDefault();
      navigator.clipboard.writeText(value).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      });
    }
  };

  return (
    <a
      href={href || '#'}
      onClick={handleCopy}
      title={label || value}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
        copied
          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
          : 'bg-white/80 hover:bg-white text-[#10211f] border border-[#d9e3e2] hover:border-[#c2412a] shadow-2xs'
      }`}
    >
      {Icon && <Icon className={`w-3.5 h-3.5 ${copied ? 'text-emerald-600' : 'text-[#c2412a]'}`} />}
      <span dir={copied ? undefined : 'ltr'}>{copied ? tr('Copié !') : value}</span>
      {!href && <Copy className="w-3 h-3 text-[#566b68] opacity-60 ms-0.5" />}
    </a>
  );
};

/* ─── Confidential Owner/Requester Block ─────────────────────── */
const ContactBlock = ({ person, label = tr('CONTACT CONFIDENTIEL') }) => {
  if (!person) return null;
  return (
    <div className="bg-[#f6faf9] border border-[#d9e3e2] rounded-xl p-3.5 mt-3 shadow-2xs">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#c2412a] tracking-wider uppercase mb-2">
        <Lock className="w-3 h-3" />
        <span>🔒 {label}</span>
      </div>
      <div className="font-semibold text-sm text-[#10211f] mb-2">{person.name}</div>
      <div className="flex flex-wrap gap-2">
        <ContactPill icon={Mail} value={person.email} href={`mailto:${person.email}`} label={tr('Envoyer un e-mail')} />
        <ContactPill icon={Phone} value={person.phone} href={`tel:${person.phone}`} label={tr('Appeler')} />
      </div>
    </div>
  );
};

/* ─── Section Header ───────────────────────────────────────── */
const SectionTitle = ({ children, count, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
    <div className="flex items-baseline gap-3">
      <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#10211f] tracking-tight">{children}</h2>
      {count != null && (
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#edf3f2] text-[#4a5f5c] border border-[#cfdcdb]">
          {trn('entrée', count)}
        </span>
      )}
    </div>
    {action}
  </div>
);

/* ─── Action Button ────────────────────────────────────────── */
const Btn = ({ children, onClick, danger, small, disabled, icon: Icon }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={danger ? 'dx-btn-danger' : 'dx-btn'}
  >
    {Icon && <Icon className={small ? 'w-3.5 h-3.5' : 'w-4 h-4'} />}
    {children}
  </button>
);

/* ─── Image Thumbnail ──────────────────────────────────────── */
const Thumb = ({ images, size = 64 }) => {
  const url = images?.find((img) => isImageMedia(img.url))?.url;
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-xl flex-shrink-0 bg-[#edf3f2] overflow-hidden border border-[#d9e3e2] relative shadow-2xs"
    >
      {url ? (
        <img src={resolveMediaUrl(url)} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#566b68]">
          <Building2 className="w-6 h-6 stroke-1" />
        </div>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   TAB: LISTINGS
══════════════════════════════════════════════════════════════ */
/* ─── Hand a listing over to its owner ────────────────────────────────────────
   The owner then receives the booking requests and answers them himself.
   An owner without an account gets one, plus an invitation to set a password. */
function OwnerAssign({ listing, token, onDone }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
    className: 'w-full bg-[#f6faf9] border border-[#d9e3e2] rounded-xl px-3 py-2 text-xs text-[#10211f] focus:outline-none focus:border-[#c2412a]'
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setDone('');
    try {
      const r = await fetch(`${API}/admin/listings/${listing.id}/owner`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setError(tr(j.error) || tr('Échec. Réessayez.')); return; }
      setDone(j.data?.invited
        ? tr('Propriétaire enregistré. Une invitation vient de partir pour qu’il choisisse son mot de passe.')
        : tr('Propriétaire mis à jour : les réservations lui arrivent désormais.'));
      setForm({ email: '', name: '', phone: '' });
      onDone();
    } catch (err) {
      setError(tr('Échec. Réessayez.'));
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 dx-btn-soft"
      >
        <UserCheck className="w-3.5 h-3.5" /> {listing.owner ? tr('Changer le propriétaire') : tr('Attribuer un propriétaire')}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl p-3 space-y-2">
      <p className="text-[11px] font-semibold text-[#4a5f5c]">
        {tr('Adresse e-mail du propriétaire. Il reçoit chaque demande de réservation et peut la confirmer lui-même.')}
      </p>
      <input type="email" required placeholder="proprietaire@exemple.ma" {...field('email')} />
      <input type="text" placeholder={tr('Nom du propriétaire (si le compte n’existe pas encore)')} {...field('name')} />
      <input type="tel" placeholder={tr('Téléphone (facultatif)')} {...field('phone')} />
      <div className="flex flex-wrap items-center gap-2">
        {/* Btn has no type, so inside a form it submits it */}
        <Btn small icon={Check} disabled={busy}>{busy ? tr('Envoi…') : tr('Enregistrer')}</Btn>
        <button
          type="button"
          onClick={() => { setOpen(false); setError(''); setDone(''); }}
          className="dx-btn-soft"
        >
          {tr('Annuler')}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {done && <p className="text-xs text-emerald-700">{done}</p>}
    </form>
  );
}

function ListingsTab({ token }) {
  const { translateCity, translateType } = useLanguage();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/listings`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      setData(j.data || []);
    } catch (err) {
      console.error('Failed to load listings:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    await fetch(`${API}/admin/listings/${id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    load();
  };

  const toggleFeatured = async (id) => {
    await fetch(`${API}/admin/listings/${id}/featured`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    load();
  };

  const statuses = [
    { id: 'ALL', label: tr('Toutes') },
    { id: 'PUBLISHED', label: tr('Publiées') },
    { id: 'PENDING', label: tr('En attente') },
    { id: 'UNPUBLISHED', label: tr('Retirées') },
  ];

  const filtered = data.filter(l => {
    const matchesFilter = filter === 'ALL' || l.status === filter;
    const matchesSearch = !search ||
      l.title?.toLowerCase().includes(search.toLowerCase()) ||
      l.city?.toLowerCase().includes(search.toLowerCase()) ||
      l.owner?.name?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#4a5f5c] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
        <span>{tr('Chargement des annonces…')}</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle
        count={filtered.length}
        action={
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-[#566b68]" />
            <input
              type="text"
              placeholder={tr('Rechercher annonce, ville, nom…')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-9 pe-4 py-2 bg-white border border-[#d9e3e2] rounded-xl text-xs text-[#10211f] placeholder:text-[#566b68] focus:outline-none focus:border-[#c2412a]"
            />
          </div>
        }
      >
        {tr('Annonces immobilières')}
      </SectionTitle>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1 custom-scrollbar">
        {statuses.map(s => (
          <button
            key={s.id}
            onClick={() => setFilter(s.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              filter === s.id
                ? 'bg-[#0d3d45] text-[#ffffff] shadow-xs'
                : 'bg-white text-[#4a5f5c] border border-[#d9e3e2] hover:border-[#c2412a]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Grid of Listings */}
      <div className="space-y-4">
        {filtered.map(l => (
          <motion.div
            key={l.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="dx-card p-5 transition-all hover:border-[#cfdcdb]"
          >
            <div className="flex flex-col md:flex-row gap-5 items-start">
              <Thumb images={l.images} size={76} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <span className="text-lg font-bold font-serif text-[#10211f] leading-snug">{l.title}</span>
                  {statusBadge(l.status)}
                  {l.isFeatured && (
                    <Badge label={tr('Mis en avant')} variant="terracotta" icon={Star} />
                  )}
                </div>

                <div className="text-xs text-[#4a5f5c] font-medium flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                  <span className="font-semibold text-[#c2412a] font-mono text-sm">{fmt(l.price)}</span>
                  <span>•</span>
                  <span>{translateCity(l.city)}</span>
                  <span>•</span>
                  <span>{translateType(l.type)}</span>
                  <span>•</span>
                  <span>{l.purpose === 'RENT' ? tr('Location') : l.purpose === 'STAY' ? (l.unitCount ? `${tr('Séjour')} · ${trn('logement', l.unitCount)}` : tr('Séjour')) : tr('Vente')}</span>
                  <span>•</span>
                  <span>{relDate(l.createdAt)}</span>
                  <span>•</span>
                  <span className="text-[#10211f] font-semibold">{trn('offre', l._count?.offers || 0)}</span>
                  <span>,</span>
                  <span className="text-[#10211f] font-semibold">{trn('demande', l._count?.inquiries || 0)}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {l.status !== 'PUBLISHED' && (
                    <Btn small icon={Check} onClick={() => setStatus(l.id, 'PUBLISHED')}>
                      {tr('Publier')}
                    </Btn>
                  )}
                  {l.status === 'PUBLISHED' && (
                    <Btn small danger icon={X} onClick={() => setStatus(l.id, 'UNPUBLISHED')}>
                      {tr('Retirer l\'annonce')}
                    </Btn>
                  )}
                  <button
                    onClick={() => toggleFeatured(l.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      l.isFeatured
                        ? 'bg-[#fbeeeb] text-[#c2412a] border-[#f0cdc6] hover:bg-[#f0cdc6]'
                        : 'bg-white text-[#4a5f5c] border-[#d9e3e2] hover:border-[#c2412a]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${l.isFeatured ? 'fill-[#c2412a] text-[#c2412a]' : 'text-[#566b68]'}`} />
                    <span>{l.isFeatured ? tr('Mis en avant') : tr('Mettre en avant')}</span>
                  </button>
                  <Btn small icon={Pencil} onClick={() => setEditing(editing === `edit-${l.id}` ? null : `edit-${l.id}`)}>
                    {editing === `edit-${l.id}` ? tr('Fermer') : tr('Modifier')}
                  </Btn>
                  {l.purpose === 'STAY' && (
                    <Btn small icon={CalendarCheck} onClick={() => setEditing(editing === `stay-${l.id}` ? null : `stay-${l.id}`)}>
                      {editing === `stay-${l.id}` ? tr('Fermer') : tr('Séjour et logements')}
                    </Btn>
                  )}
                </div>
                {needsSableRougeUpdate(l) && <SableRougeUpdate listing={l} token={token} onDone={load} />}
                {editing === `edit-${l.id}` && <ListingEditor key={l.id} listing={l} token={token} onSaved={load} onClose={() => setEditing(null)} />}
                {editing === `stay-${l.id}` && <StayEditor listing={l} token={token} onSaved={load} />}

                <ContactBlock person={l.owner} label={tr('PROPRIÉTAIRE DU BIEN')} />
                <OwnerAssign listing={l} token={token} onDone={load} />
              </div>
            </div>
          </motion.div>
        ))}

        {filtered.length === 0 && (
          <div className="dx-card p-12 text-center text-[#566b68]">
            <Inbox className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#c2412a]" />
            <p className="text-sm font-medium">{tr('Aucune annonce trouvée dans cette catégorie.')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB: REQUESTS
══════════════════════════════════════════════════════════════ */
function RequestsTab({ token }) {
  const { translateAmenity, translateCity, translateType } = useLanguage();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/requests`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      setData(j.data || []);
    } catch (err) {
      console.error('Failed to load requests:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    await fetch(`${API}/admin/requests/${id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#4a5f5c] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
        <span>{tr('Chargement des demandes client…')}</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>{tr('Demandes d\'acheteurs & locataires')}</SectionTitle>

      <div className="space-y-4">
        {data.map(req => (
          <motion.div
            key={req.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="dx-card p-5"
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge
                label={req.purpose === 'RENT' ? tr('Location') : tr('Achat')}
                variant={req.purpose === 'RENT' ? 'blue' : 'purple'}
              />
              <Badge label={translateType(req.type) || tr('Tout type')} variant="neutral" />
              {statusBadge(req.status)}
              <span className="text-xs text-[#566b68] ms-auto font-medium">{relDate(req.createdAt)}</span>
            </div>

            <div className="text-sm font-semibold text-[#10211f] mb-2 flex flex-wrap gap-x-4 gap-y-1">
              <span>📍 {tr('Ville :')} <span className="text-[#c2412a]">{translateCity(req.city)}</span>{req.neighborhood && ` (${req.neighborhood})`}</span>
              {req.maxBudget && <span>💰 {tr('Budget max :')} <span className="font-mono text-[#c2412a]">{fmt(req.maxBudget)}</span></span>}
              {req.minBedrooms && <span>🛏 {tr('Min. {0} ch.', req.minBedrooms)}</span>}
            </div>

            <div className="bg-[#f6faf9] border-s-3 border-[#c2412a] rounded-e-xl p-3.5 my-3 text-sm text-[#2b4744] leading-relaxed italic">
              "{req.description}"
            </div>

            {req.amenities?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {req.amenities.map(a => (
                  <span key={a} className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#edf3f2] text-[#4a5f5c]">
                    {translateAmenity(a)}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 mb-2">
              {req.status === 'ACTIVE' && (
                <Btn small danger icon={X} onClick={() => setStatus(req.id, 'CLOSED')}>
                  {tr('Fermer la demande')}
                </Btn>
              )}
              {req.status !== 'ACTIVE' && (
                <Btn small icon={RefreshCw} onClick={() => setStatus(req.id, 'ACTIVE')}>
                  {tr('Réactiver')}
                </Btn>
              )}
            </div>

            <ContactBlock person={req.requester} label={tr('DEMANDEUR — CONTACT CLIENT')} />
          </motion.div>
        ))}

        {data.length === 0 && (
          <div className="dx-card p-12 text-center text-[#566b68]">
            <ClipboardList className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#c2412a]" />
            <p className="text-sm font-medium">{tr('Aucune demande soumise pour le moment.')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB: OFFERS
══════════════════════════════════════════════════════════════ */
function OffersTab({ token }) {
  const { translateCity } = useLanguage();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/offers`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      setData(j.data || []);
    } catch (err) {
      console.error('Failed to load offers:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const updateOffer = async (id, status) => {
    await fetch(`${API}/admin/offers/${id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, adminNote: notes[id] })
    });
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#4a5f5c] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
        <span>{tr('Chargement des offres d\'achat…')}</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>{tr('Offres d\'achat & location')}</SectionTitle>

      <div className="space-y-4">
        {data.map(o => (
          <motion.div
            key={o.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="dx-card p-5"
          >
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={o.listing?.images} size={68} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <span className="text-xl font-bold font-mono text-[#c2412a]">{fmt(o.amount)}</span>
                  {statusBadge(o.status)}
                  <span className="text-xs text-[#566b68] ms-auto font-medium">{relDate(o.createdAt)}</span>
                </div>

                <div className="text-xs font-semibold text-[#10211f] mb-3">
                  {tr('Annonce :')} {o.listing?.title || tr('Bien non disponible')} — {translateCity(o.listing?.city)}
                </div>

                {o.message && (
                  <div className="bg-[#f6faf9] border-s-3 border-[#c2412a] rounded-e-xl p-3 my-2 text-xs text-[#2b4744] leading-relaxed italic">
                    "{o.message}"
                  </div>
                )}

                {o.conditions && (
                  <div className="text-xs text-[#4a5f5c] mb-2 font-medium">
                    {tr('Conditions :')} <span className="text-[#10211f]">{o.conditions}</span>
                  </div>
                )}

                <div className="text-xs text-[#566b68] mb-3">
                  {tr('Mode de contact préféré :')} <span className="font-semibold text-[#10211f] uppercase">{tr(o.contactPreference) || tr('Téléphone')}</span>
                </div>

                {/* Admin Note field */}
                <div className="mb-3">
                  <textarea
                    value={notes[o.id] !== undefined ? notes[o.id] : (o.ownerResponse || '')}
                    onChange={e => setNotes(n => ({ ...n, [o.id]: e.target.value }))}
                    placeholder={tr('Note interne / message à transmettre...')}
                    rows={2}
                    className="w-full bg-[#f6faf9] border border-[#d9e3e2] rounded-xl p-3 text-xs text-[#10211f] focus:outline-none focus:border-[#c2412a]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {o.status === 'PENDING' && (
                    <>
                      <Btn small icon={Check} onClick={() => updateOffer(o.id, 'ACCEPTED')}>
                        {tr('Transmettre (Accepté)')}
                      </Btn>
                      <Btn small danger icon={X} onClick={() => updateOffer(o.id, 'REJECTED')}>
                        {tr('Refuser')}
                      </Btn>
                    </>
                  )}
                  {o.status !== 'PENDING' && (
                    <Btn small icon={RefreshCw} onClick={() => updateOffer(o.id, 'PENDING')}>
                      {tr('Remettre en attente')}
                    </Btn>
                  )}
                  <button
                    onClick={() => updateOffer(o.id, o.status)}
                    className="dx-btn-soft"
                  >
                    💾 {tr('Enregistrer note')}
                  </button>
                </div>

                {/* Dual Contact Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <ContactBlock person={o.buyer} label={tr('ACHETEUR / LOCATAIRE')} />
                  <ContactBlock person={o.owner} label={tr('PROPRIÉTAIRE DU BIEN')} />
                </div>
              </div>
            </div>
          </motion.div>
        ))}

        {data.length === 0 && (
          <div className="dx-card p-12 text-center text-[#566b68]">
            <MessageSquareQuote className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#c2412a]" />
            <p className="text-sm font-medium">{tr('Aucune offre soumise pour le moment.')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB: BOOKINGS (stays by the night)
══════════════════════════════════════════════════════════════ */
const dayText = (iso) => new Date(iso).toLocaleDateString(adminLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const nightsOf = (b) => Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);

const r401 = (err) => /auth|401/i.test(String(err?.message));

function BookingsTab({ token }) {
  const { translateCity } = useLanguage();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/bookings`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      setData(j.data || []);
      setLoadError('');
    } catch (err) {
      console.error('Failed to load bookings:', err);
      setLoadError(r401(err) ? tr('Session expirée : déconnectez-vous puis reconnectez-vous.') : tr('Impossible de charger les réservations. Réessayez.'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const update = async (id, status) => {
    setErrors((e) => ({ ...e, [id]: '' }));
    const r = await fetch(`${API}/admin/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, adminNote: notes[id] })
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setErrors((e) => ({ ...e, [id]: tr(j.error) || 'Échec. Réessayez.' }));
      return;
    }
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#4a5f5c] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
        <span>{tr('Chargement des réservations…')}</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>{tr('Réservations de séjours')}</SectionTitle>
      <p className="-mt-3 mb-6 text-sm text-[#4a5f5c]">{tr('Appelez le client, puis confirmez ou refusez. Le client reçoit un e-mail, et les dates confirmées se ferment sur le site.')}</p>

      <div className="space-y-4">
        {data.map(b => (
          <div key={b.id} className="dx-card p-5">
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={b.listing?.images} size={68} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <span className="text-xl font-bold font-mono text-[#c2412a]">{fmt(b.total)}</span>
                  {statusBadge(b.status)}
                  <span className="text-xs text-[#566b68] ms-auto font-medium">{relDate(b.createdAt)}</span>
                </div>
                <div className="text-xs font-semibold text-[#10211f] mb-2">
                  {b.listing?.title || tr('Bien non disponible')} — {translateCity(b.listing?.city)}{b.unit && <> · <span className="text-[#c2412a]">{b.unit.name}</span></>}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#10211f] mb-2">
                  <span><strong>{tr('Arrivée')}</strong> {dayText(b.checkIn)}</span>
                  <span><strong>{tr('Départ')}</strong> {dayText(b.checkOut)}</span>
                  <span>{trn('nuit', nightsOf(b))} · {tr('{0} pers.', b.guests)}</span>
                </div>
                {b.message && (
                  <div className="bg-[#f6faf9] border-s-3 border-[#c2412a] rounded-e-xl p-3 my-2 text-xs text-[#2b4744] leading-relaxed italic">"{b.message}"</div>
                )}
                <textarea
                  value={notes[b.id] !== undefined ? notes[b.id] : (b.adminNote || '')}
                  onChange={e => setNotes(n => ({ ...n, [b.id]: e.target.value }))}
                  placeholder={tr('Note interne (acompte reçu, heure d’arrivée…)')}
                  rows={2}
                  className="w-full bg-[#f6faf9] border border-[#d9e3e2] rounded-xl p-3 text-xs text-[#10211f] focus:outline-none focus:border-[#c2412a] mb-3"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {b.status !== 'CONFIRMED' && <Btn small icon={Check} onClick={() => update(b.id, 'CONFIRMED')}>{tr('Confirmer')}</Btn>}
                  {b.status === 'PENDING' && <Btn small danger icon={X} onClick={() => update(b.id, 'DECLINED')}>{tr('Refuser')}</Btn>}
                  {b.status === 'CONFIRMED' && <Btn small danger icon={X} onClick={() => update(b.id, 'CANCELLED')}>{tr('Annuler le séjour')}</Btn>}
                  {b.status !== 'PENDING' && <Btn small icon={RefreshCw} onClick={() => update(b.id, 'PENDING')}>{tr('Remettre en attente')}</Btn>}
                  <button onClick={() => update(b.id, b.status)} className="dx-btn-soft">{tr('Enregistrer la note')}</button>
                </div>
                {errors[b.id] && <p role="alert" className="mt-2 text-sm text-rose-700">{errors[b.id]}</p>}
                <ContactBlock person={{ ...b.guest, phone: b.phone || b.guest?.phone }} label={tr('CLIENT')} />
              </div>
            </div>
          </div>
        ))}

        {loadError && <p role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800">{loadError}</p>}

        {data.length === 0 && !loadError && (
          <div className="dx-card p-12 text-center text-[#566b68]">
            <CalendarCheck className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#c2412a]" />
            <p className="text-sm font-medium">{tr('Aucune demande de réservation pour le moment.')}</p>
          </div>
        )}
      </div>
      <ReviewsAdmin token={token} />
    </div>
  );
}

/** Guest reviews, newest first. The team takes a review off the site if it breaks the rules, and can put it back. */
function ReviewsAdmin({ token }) {
  const { t } = useLanguage();
  const [data, setData] = useState([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/reviews`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error();
      setData((await r.json()).data || []);
      setError('');
    } catch {
      setError(tr('Impossible de charger les avis.'));
    }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const setHidden = async (id, hidden) => {
    const r = await fetch(`${API}/admin/reviews/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ hidden })
    });
    if (r.ok) load(); else setError(tr('Échec. Réessayez.'));
  };

  return (
    <div className="mt-10">
      <SectionTitle count={data.length}>{tr('Avis des voyageurs')}</SectionTitle>
      {error && <p role="alert" className="text-sm text-rose-700 mb-3">{error}</p>}
      {data.length === 0 ? (
        <p className="text-sm text-[#566b68]">{tr('Aucun avis pour le moment. Un client peut noter un séjour confirmé une fois la date de départ passée. La note moyenne s’affiche sur le site à partir de 3 avis.')}</p>
      ) : (
        <div className="space-y-3">
          {data.map(r => (
            <div key={r.id} className={`border border-[#d9e3e2] rounded-2xl p-4 flex flex-col sm:flex-row gap-3 sm:items-start ${r.hidden ? 'bg-[#edf3f2]' : 'bg-white'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-[#c2412a]" aria-label={t('stay.rateStars', r.rating)}>{'★'.repeat(r.rating)}<span className="text-[#cfdcdb]">{'★'.repeat(5 - r.rating)}</span></span>
                  <strong className="text-[#10211f]">{r.name}</strong>
                  <span className="text-xs text-[#566b68]">{relDate(r.createdAt)} · {r.listingTitle}{r.room ? ` · ${r.room}` : ''}</span>
                  {r.hidden && <span className="px-2 py-0.5 rounded-full bg-white border border-[#d9e3e2] text-[11px] text-[#4a5f5c]">{tr('Retiré du site')}</span>}
                </div>
                {r.comment && <p className="mt-1.5 text-sm text-[#2b4744] whitespace-pre-line" dir="auto">{r.comment}</p>}
                {r.hasIssue && <p className="mt-1.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2" dir="auto"><strong>{tr('Problème signalé (privé) :')}</strong>{' '}{r.issueText}</p>}
                {r.ownerReply && <p className="mt-1.5 text-xs text-[#2b4744] border-s-2 border-[#10211f] ps-2" dir="auto"><strong>{tr('Réponse du propriétaire :')}</strong>{' '}{r.ownerReply}</p>}
              </div>
              {r.hidden
                ? <Btn small icon={Check} onClick={() => setHidden(r.id, false)}>{tr('Remettre sur le site')}</Btn>
                : <Btn small danger icon={X} onClick={() => setHidden(r.id, true)}>{tr('Retirer du site')}</Btn>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB: MESSAGES / CONTACTS
══════════════════════════════════════════════════════════════ */
/** Every hotel or residence owner, with this month's numbers per place. Owners are added from « Annonces » (Propriétaire). */
function OwnersTab({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch(`${API}/admin/owners`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((res) => setData(res.data || []))
      .catch(() => setError(tr('Impossible de charger les propriétaires.')));
  }, [token]);
  const owners = (data || []).filter((o) => !o.team);
  const teamPlaces = (data || []).filter((o) => o.team).flatMap((o) => o.places);

  return (
    <div>
      <SectionTitle count={owners.length}>{tr('Propriétaires d’hôtels et de résidences')}</SectionTitle>
      <p className="text-sm text-[#4a5f5c] mb-5 max-w-2xl">{tr('Chaque propriétaire a son propre espace sur /espace-proprietaire : réservations, revenus, calendrier et avis de ses établissements seulement. Pour en ajouter un, ouvrez « Annonces », choisissez l’hôtel puis « Propriétaire » : il reçoit un e-mail pour choisir son mot de passe. Chiffres du mois en cours, séjours confirmés comptés à la date d’arrivée.')}</p>
      {error && <p role="alert" className="text-sm text-rose-700 mb-3">{error}</p>}
      {!data && !error && <Loader2 className="w-6 h-6 animate-spin text-[#c2412a]" />}
      {data && owners.length === 0 && <p className="text-sm text-[#566b68] mb-6">{tr('Aucun propriétaire pour le moment.')}</p>}
      <div className="space-y-4">
        {owners.map((o) => (
          <div key={o.id} className="dx-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <strong className="text-[#10211f]">{o.name}</strong>
                <p className="text-xs text-[#566b68]">{o.email}{o.phone && <> · <bdi dir="ltr">{o.phone}</bdi></>}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-[#f1f6f5] text-[#10211f]"><strong>{cash(o.revenueThisMonth)}</strong>{' '}{tr('ce mois')}</span>
                {o.pending > 0 && <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900">{tr('{0} en attente', o.pending)}</span>}
                {o.openProblems > 0 && <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-900">{trn('problème', o.openProblems)}</span>}
              </div>
            </div>
            <PlacesTable places={o.places} />
          </div>
        ))}
      </div>
      {teamPlaces.length > 0 && (
        <div className="mt-8">
          <SectionTitle count={teamPlaces.length}>{tr('Établissements sans propriétaire')}</SectionTitle>
          <p className="text-sm text-[#4a5f5c] mb-3">{tr('Gérés par l’équipe Atlassi. Ajoutez un propriétaire depuis « Annonces » pour lui ouvrir son espace.')}</p>
          <div className="dx-card p-4"><PlacesTable places={teamPlaces} /></div>
        </div>
      )}
    </div>
  );
}

function PlacesTable({ places }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs min-w-[520px]">
        <thead>
          <tr className="text-[#566b68] text-start">
            <th className="font-medium pb-2 text-start">{tr('Établissement')}</th><th className="font-medium pb-2 text-start">{tr('Logements')}</th><th className="font-medium pb-2 text-end">{tr('Ce mois')}</th><th className="font-medium pb-2 text-end">{tr('En attente')}</th><th className="font-medium pb-2 text-end">{tr('Avis')}</th>
          </tr>
        </thead>
        <tbody>
          {places.map((p) => (
            <tr key={p.id} className="border-t border-[#e3ebea]">
              <td className="py-2 pe-2 text-[#10211f] font-semibold">{p.title}{p.status !== 'PUBLISHED' && <span className="ms-1.5 font-normal text-[#566b68]">{tr('(hors ligne)')}</span>}</td>
              <td className="py-2">{p.rooms || 1}</td>
              <td className="py-2 text-end">{cash(p.revenueThisMonth)}</td>
              <td className="py-2 text-end">{p.pending}</td>
              <td className="py-2 text-end">{p.reviewCount ? `${p.reviewAvg ?? '—'} ★ (${p.reviewCount})` : '—'}{p.openProblems > 0 && <span className="ms-1 text-rose-800">· {p.openProblems} !</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ContactsTab({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/contacts`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      setData(j.data || []);
    } catch (err) {
      console.error('Failed to load contacts:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const update = async (id, status) => {
    await fetch(`${API}/admin/contacts/${id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, adminNote: notes[id] })
    });
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#4a5f5c] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
        <span>{tr('Chargement des messages de contact…')}</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>{tr('Demandes de contact & messages')}</SectionTitle>

      <div className="space-y-4">
        {data.map(c => (
          <motion.div
            key={c.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`bg-white border rounded-2xl p-5 ${
              c.status === 'UNREAD' ? 'border-amber-300 ring-2 ring-amber-100' : 'border-[#d9e3e2]'
            }`}
          >
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={c.listing?.images} size={60} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-base font-bold font-serif text-[#10211f]">
                    {c.listing?.title || tr('Bien non spécifié')}
                  </span>
                  {statusBadge(c.status)}
                  <span className="text-xs text-[#566b68] ms-auto font-medium">{relDate(c.createdAt)}</span>
                </div>

                <div className="bg-[#f6faf9] border-s-3 border-[#c2412a] rounded-e-xl p-3.5 my-2 text-xs text-[#2b4744] leading-relaxed">
                  "{c.message}"
                </div>

                <div className="mb-3">
                  <textarea
                    value={notes[c.id] !== undefined ? notes[c.id] : (c.adminNote || '')}
                    onChange={e => setNotes(n => ({ ...n, [c.id]: e.target.value }))}
                    placeholder={tr('Note interne d\'accompagnement…')}
                    rows={2}
                    className="w-full bg-[#f6faf9] border border-[#d9e3e2] rounded-xl p-3 text-xs text-[#10211f] focus:outline-none focus:border-[#c2412a]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {c.status === 'UNREAD' && (
                    <Btn small icon={Check} onClick={() => update(c.id, 'READ')}>
                      {tr('Marquer comme lu')}
                    </Btn>
                  )}
                  <button
                    onClick={() => update(c.id, c.status)}
                    className="dx-btn-soft"
                  >
                    💾 {tr('Enregistrer note')}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <ContactBlock person={c.sender} label={tr('EXPÉDITEUR DU MESSAGE')} />
                  <ContactBlock person={c.recipient} label={tr('DESTINATAIRE (PROPRIÉTAIRE)')} />
                </div>
              </div>
            </div>
          </motion.div>
        ))}

        {data.length === 0 && (
          <div className="dx-card p-12 text-center text-[#566b68]">
            <Mail className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#c2412a]" />
            <p className="text-sm font-medium">{tr('Aucun message de contact enregistré.')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB: USERS
══════════════════════════════════════════════════════════════ */
function UsersTab({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/users`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      setData(j.data || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#4a5f5c] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
        <span>{tr('Chargement des utilisateurs inscrits…')}</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>{tr('Utilisateurs & Membres')}</SectionTitle>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.map(u => (
          <motion.div
            key={u.id}
            layout
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="dx-card p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#10211f] to-[#c2412a] text-white flex items-center justify-center font-bold text-lg shadow-xs flex-shrink-0">
                  {u.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-[#10211f] truncate">{u.name}</div>
                  <div className="text-xs text-[#566b68]">{tr('Inscrit')} {relDate(u.createdAt)}</div>
                </div>
                {u.phoneVerified && (
                  <Badge label={tr('Vérifié')} variant="green" icon={CheckCircle2} />
                )}
              </div>

              <div className="space-y-1.5 mb-4">
                <ContactPill icon={Mail} value={u.email} href={`mailto:${u.email}`} />
                <ContactPill icon={Phone} value={u.phone} href={`tel:${u.phone}`} />
              </div>
            </div>

            <div className="pt-3 border-t border-[#edf3f2] flex items-center justify-between text-xs text-[#4a5f5c] font-medium">
              <span>🏠 {trn('annonce', u.listingsCount || 0)}</span>
              <span>📋 {trn('demande', u.requestsCount || 0)}</span>
              <span>💬 {trn('offre', u.offersCount || 0)}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   ADMIN LOGIN SCREEN
══════════════════════════════════════════════════════════════ */
function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const r = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      let j;
      try {
        j = await r.clone().json();
      } catch {
        const text = await r.text().catch(() => '');
        j = { error: text || tr('Erreur serveur (HTTP {0})', r.status) };
      }
      if (!r.ok) {
        setError(tr(j.error) || tr('Identifiants incorrects.'));
        setLoading(false);
        return;
      }
      if (j.data?.user?.role !== 'ADMIN') {
        setError(tr('Accès réservé exclusivement aux administrateurs Atlassi.'));
        setLoading(false);
        return;
      }
      onLogin(j.data.token, j.data.user);
    } catch {
      setError(tr('Impossible de joindre le serveur.'));
      setLoading(false);
    }
  };

  return (
    <div className="dx flex items-center justify-center p-4 font-sans text-[#10211f]">
      <div className="w-full max-w-md">
        {/* Editorial Brand Header */}
        <div className="flex justify-center mb-6"><DashLanguages /></div>
        <div className="text-center mb-8">
          <a href="/" aria-label={tr('Atlassi')} className="inline-block"><Logo /></a>
          <div className="text-xs uppercase tracking-widest text-[#566b68] font-semibold mt-2">
            {tr('Console d\'Administration')}
          </div>
        </div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="dx-card p-8"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-[#fbeeeb] text-[#c2412a] rounded-2xl">
              <ShieldCheck className="w-6 h-6 stroke-1.5" />
            </div>
            <div>
              <h1 className="text-lg font-bold font-serif text-[#10211f]">{tr('Accès Administrateur')}</h1>
              <p className="text-xs text-[#566b68]">{tr('Veuillez vous authentifier pour continuer')}</p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#4a5f5c] mb-1.5">
                {tr('Adresse e-mail')}
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl text-sm text-[#10211f] focus:outline-none focus:border-[#c2412a] transition-colors"
                placeholder="admin@atlassi.ma"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#4a5f5c] mb-1.5">
                {tr('Mot de passe')}
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl text-sm text-[#10211f] focus:outline-none focus:border-[#c2412a] transition-colors"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 dx-btn font-semibold text-sm rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#c2412a]" />
                  <span>{tr('Connexion en cours…')}</span>
                </>
              ) : (
                <span>{tr('Se connecter')}</span>
              )}
            </button>
          </form>

          <p className="text-center text-[11px] text-[#566b68] mt-6">
            {tr('Accès sécurisé réservé à l\'équipe Atlassi Maroc')}
          </p>
        </motion.div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DASHBOARD SHELL
══════════════════════════════════════════════════════════════ */
const TABS = [
  { id: 'home', label: 'Tableau de bord', short: 'Accueil', icon: LayoutDashboard },
  { id: 'listings', label: 'Annonces', icon: Building2 },
  { id: 'bookings', label: 'Réservations', short: 'Séjours', icon: CalendarCheck },
  { id: 'calendar', label: 'Calendrier', icon: CalendarDays },
  { id: 'happy', label: 'Happy Night', icon: PartyPopper },
  { id: 'publish', label: 'Publier un bien', short: 'Publier', icon: FilePlus2 },
  { id: 'contacts', label: 'Messages', icon: Mail },
  { id: 'requests', label: 'Demandes', icon: ClipboardList },
  { id: 'offers', label: 'Offres', icon: MessageSquareQuote },
  { id: 'owners', label: 'Propriétaires', icon: KeyRound },
  { id: 'guests', label: 'Clients', icon: UserX },
  { id: 'users', label: 'Utilisateurs', icon: Users },
];

const tabFromHash = () => {
  const id = window.location.hash.slice(1);
  return TABS.some((t) => t.id === id) ? id : 'home';
};

function Dashboard({ token, admin, onLogout }) {
  const [tab, setTab] = useState(tabFromHash);
  const [stats, setStats] = useState(null);

  // The numbers in the menu follow the work done on each page
  useEffect(() => {
    fetch(`${API}/admin/stats`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(j => setStats(j.data))
      .catch(() => {});
  }, [token, tab]);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const open = (id) => {
    setTab(id);
    window.history.replaceState(null, '', `${ADMIN_PATH}#${id}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const waiting = {
    listings: stats?.pendingListings, bookings: stats?.pendingBookings, contacts: stats?.unreadContacts,
    offers: stats?.pendingOffers, requests: stats?.activeRequests, happy: stats?.newHappyNights
  };
  const items = TABS.map((t) => ({ ...t, label: tr(t.label), short: t.short && tr(t.short), count: waiting[t.id] || 0, alert: ['bookings', 'happy', 'contacts', 'listings'].includes(t.id) }));
  const pending = waiting.bookings || 0;

  return (
    <DashShell
      items={items}
      active={tab}
      onSelect={open}
      label={tr('Administration')}
      homeLabel={tr('Voir le site')}
      menuLabel={tr('Menu')}
      closeLabel={tr('Fermer le menu')}
      barItems={['home', 'listings', 'bookings', 'calendar']}
      user={{ name: admin.name, role: tr('Administrateur') }}
      utils={[{ label: tr('Voir le site'), icon: Home, href: '/' }, { label: tr('Déconnexion'), icon: LogOut, onClick: onLogout }]}
      extra={<DashLanguages />}
      title={tab === 'home' ? tr('Bonjour {0}', admin.name?.split(' ')[0] || '') : tr(TABS.find((t) => t.id === tab).label)}
      subtitle={new Date().toLocaleDateString(adminLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}
      actions={(
        <>
          <button type="button" onClick={() => open('bookings')} aria-label={pending ? tr('{0} à confirmer', trn('réservation', pending)) : tr('Réservations')} className="dx-btn-soft relative !px-3 !min-h-11">
            <Bell className="w-5 h-5" aria-hidden="true" />
            {pending > 0 && <span className="absolute top-0 end-0 w-3 h-3 rounded-full bg-[#c2412a] ring-2 ring-white" aria-hidden="true" />}
          </button>
          {tab !== 'publish' && <button type="button" onClick={() => open('publish')} aria-label={tr('Nouveau bien')} className="dx-btn !px-3 sm:!px-4 !min-h-11"><Plus className="w-5 h-5" aria-hidden="true" /><span className="hidden sm:inline">{tr('Nouveau bien')}</span></button>}
        </>
      )}
    >
      {tab === 'home' && <AdminHome token={token} stats={stats} onOpen={open} />}
      {tab === 'publish' && <PublishTab token={token} />}
      {tab === 'listings' && <ListingsTab token={token} />}
      {tab === 'requests' && <RequestsTab token={token} />}
      {tab === 'bookings' && <BookingsTab token={token} />}
      {tab === 'calendar' && <CalendarBoard token={token} />}
      {tab === 'happy' && <HappyNightsTab token={token} />}
      {tab === 'guests' && <GuestsTab token={token} />}
      {tab === 'owners' && <OwnersTab token={token} />}
      {tab === 'offers' && <OffersTab token={token} />}
      {tab === 'contacts' && <ContactsTab token={token} />}
      {tab === 'users' && <UsersTab token={token} />}
    </DashShell>
  );
}

/* ═══════════════════════════════════════════════════════════
   ROOT ADMIN PAGE COMPONENT
══════════════════════════════════════════════════════════════ */
export default function AdminPage() {
  useLanguage(); // the whole page is written again when the language changes
  const [auth, setAuth] = useState(() => {
    try {
      const t = sessionStorage.getItem('atlassi-admin-token');
      const u = sessionStorage.getItem('atlassi-admin-user');
      return t && u ? { token: t, user: JSON.parse(u) } : null;
    } catch {
      return null;
    }
  });

  const handleLogin = (token, user) => {
    sessionStorage.setItem('atlassi-admin-token', token);
    sessionStorage.setItem('atlassi-admin-user', JSON.stringify(user));
    setAuth({ token, user });
  };

  const handleLogout = () => {
    sessionStorage.removeItem('atlassi-admin-token');
    sessionStorage.removeItem('atlassi-admin-user');
    setAuth(null);
  };

  if (!auth) return <AdminLogin onLogin={handleLogin} />;
  return <Dashboard token={auth.token} admin={auth.user} onLogout={handleLogout} />;
}
