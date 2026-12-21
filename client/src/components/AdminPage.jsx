import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  KeyRound,
  Loader2
} from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';
import { PublishTab } from './PublishTab';
import { StayEditor } from './AdminStay';
import { ListingEditor } from './AdminListingEdit';
import { SableRougeUpdate, needsSableRougeUpdate } from './SableRougeUpdate';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const API = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;

/* ─── Helpers ─────────────────────────────────────────── */
const fmt = (n) =>
  n == null ? '—' : n === 0 ? 'Prix sur demande' : new Intl.NumberFormat('fr-MA').format(n) + ' MAD';

const relDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const diff = Math.round((Date.now() - d) / 86400000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Hier';
  return `Il y a ${diff} j`;
};

/* ─── Editorial Status Badge ─────────────────────────────────── */
const Badge = ({ label, variant = 'neutral', icon: Icon }) => {
  const variants = {
    green: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    red: 'bg-rose-50 text-rose-800 border-rose-200/80',
    amber: 'bg-amber-50 text-amber-900 border-amber-200/80',
    blue: 'bg-sky-50 text-sky-800 border-sky-200/80',
    purple: 'bg-purple-50 text-purple-900 border-purple-200/80',
    terracotta: 'bg-[#f5ece6] text-[#bd6b46] border-[#e8d2c4]',
    neutral: 'bg-[#f0ede6] text-[#55605b] border-[#ded7cb]',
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
    PUBLISHED: ['Publié', 'green', CheckCircle2],
    PENDING: ['En attente', 'amber', RefreshCw],
    UNPUBLISHED: ['Retiré', 'red', X],
    SOLD: ['Vendu', 'purple', CheckCircle2],
    ACTIVE: ['Actif', 'green', Sparkles],
    CLOSED: ['Fermé', 'red', X],
    ACCEPTED: ['Accepté', 'green', CheckCircle2],
    REJECTED: ['Refusé', 'red', X],
    READ: ['Lu', 'blue', CheckCircle2],
    UNREAD: ['Non lu', 'amber', AlertCircle],
    CONFIRMED: ['Confirmée', 'green', CheckCircle2],
    DECLINED: ['Refusée', 'red', X],
    CANCELLED: ['Annulée', 'neutral', X],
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
          : 'bg-white/80 hover:bg-white text-[#19221f] border border-[#e5e0d8] hover:border-[#bd6b46] shadow-2xs'
      }`}
    >
      {Icon && <Icon className={`w-3.5 h-3.5 ${copied ? 'text-emerald-600' : 'text-[#bd6b46]'}`} />}
      <span>{copied ? 'Copié !' : value}</span>
      {!href && <Copy className="w-3 h-3 text-[#7d8882] opacity-60 ml-0.5" />}
    </a>
  );
};

/* ─── Confidential Owner/Requester Block ─────────────────────── */
const ContactBlock = ({ person, label = 'CONTACT CONFIDENTIEL' }) => {
  if (!person) return null;
  return (
    <div className="bg-[#fcfaf7] border border-[#e7e2d8] rounded-xl p-3.5 mt-3 shadow-2xs">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#bd6b46] tracking-wider uppercase mb-2">
        <Lock className="w-3 h-3" />
        <span>🔒 {label}</span>
      </div>
      <div className="font-semibold text-sm text-[#19221f] mb-2">{person.name}</div>
      <div className="flex flex-wrap gap-2">
        <ContactPill icon={Mail} value={person.email} href={`mailto:${person.email}`} label="Envoyer un e-mail" />
        <ContactPill icon={Phone} value={person.phone} href={`tel:${person.phone}`} label="Appeler" />
      </div>
    </div>
  );
};

/* ─── Stat Card Component ────────────────────────────────────── */
const StatCard = ({ label, value, sub, accentColor, icon: Icon }) => (
  <motion.div
    whileHover={{ y: -2 }}
    className="bg-white border border-[#e7e2d8] rounded-2xl p-5 shadow-morocco flex flex-col justify-between transition-all"
  >
    <div className="flex items-center justify-between mb-3">
      <span className="text-[11px] font-bold tracking-widest text-[#7d8882] uppercase">{label}</span>
      <div className={`p-2 rounded-xl ${accentColor}`}>
        <Icon className="w-4 h-4" />
      </div>
    </div>
    <div>
      <div className="text-3xl font-bold font-serif text-[#19221f] tabular-nums tracking-tight leading-none mb-1">
        {value != null ? value : '—'}
      </div>
      {sub && <div className="text-xs text-[#55605b] font-medium">{sub}</div>}
    </div>
  </motion.div>
);

/* ─── Section Header ───────────────────────────────────────── */
const SectionTitle = ({ children, count, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
    <div className="flex items-baseline gap-3">
      <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#19221f] tracking-tight">{children}</h2>
      {count != null && (
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#f0ede6] text-[#55605b] border border-[#ded7cb]">
          {count} entrée{count !== 1 ? 's' : ''}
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
    className={`inline-flex items-center gap-1.5 font-medium rounded-lg transition-all cursor-pointer ${
      small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
    } ${
      danger
        ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 shadow-2xs'
        : 'bg-[#19221f] hover:bg-[#2c3a35] text-[#f9f8f5] shadow-xs'
    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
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
      className="rounded-xl flex-shrink-0 bg-[#f0ede6] overflow-hidden border border-[#e5e0d8] relative shadow-2xs"
    >
      {url ? (
        <img src={resolveMediaUrl(url)} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#7d8882]">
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
    className: 'w-full bg-[#fdfbf7] border border-[#e7e2d8] rounded-xl px-3 py-2 text-xs text-[#19221f] focus:outline-none focus:border-[#bd6b46]'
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
      if (!r.ok) { setError(j.error || 'Échec. Réessayez.'); return; }
      setDone(j.data?.invited
        ? 'Propriétaire enregistré. Une invitation vient de partir pour qu’il choisisse son mot de passe.'
        : 'Propriétaire mis à jour : les réservations lui arrivent désormais.');
      setForm({ email: '', name: '', phone: '' });
      onDone();
    } catch (err) {
      setError('Échec. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f0ede6] hover:bg-[#e5e0d8] text-[#19221f] border border-[#ded7cb] cursor-pointer"
      >
        <UserCheck className="w-3.5 h-3.5" /> {listing.owner ? 'Changer le propriétaire' : 'Attribuer un propriétaire'}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 bg-[#fcfaf7] border border-[#e7e2d8] rounded-xl p-3 space-y-2">
      <p className="text-[11px] font-semibold text-[#55605b]">
        Adresse e-mail du propriétaire. Il reçoit chaque demande de réservation et peut la confirmer lui-même.
      </p>
      <input type="email" required placeholder="proprietaire@exemple.ma" {...field('email')} />
      <input type="text" placeholder="Nom du propriétaire (si le compte n’existe pas encore)" {...field('name')} />
      <input type="tel" placeholder="Téléphone (facultatif)" {...field('phone')} />
      <div className="flex flex-wrap items-center gap-2">
        {/* Btn has no type, so inside a form it submits it */}
        <Btn small icon={Check} disabled={busy}>{busy ? 'Envoi…' : 'Enregistrer'}</Btn>
        <button
          type="button"
          onClick={() => { setOpen(false); setError(''); setDone(''); }}
          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f0ede6] hover:bg-[#e5e0d8] text-[#19221f] border border-[#ded7cb] cursor-pointer"
        >
          Annuler
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {done && <p className="text-xs text-emerald-700">{done}</p>}
    </form>
  );
}

function ListingsTab({ token }) {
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
    { id: 'ALL', label: 'Toutes' },
    { id: 'PUBLISHED', label: 'Publiées' },
    { id: 'PENDING', label: 'En attente' },
    { id: 'UNPUBLISHED', label: 'Retirées' },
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
      <div className="flex items-center justify-center py-20 text-[#55605b] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#bd6b46]" />
        <span>Chargement des annonces…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle
        count={filtered.length}
        action={
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7d8882]" />
            <input
              type="text"
              placeholder="Rechercher annonce, ville, nom…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#e7e2d8] rounded-xl text-xs text-[#19221f] placeholder:text-[#7d8882] focus:outline-none focus:border-[#bd6b46]"
            />
          </div>
        }
      >
        Annonces immobilières
      </SectionTitle>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1 custom-scrollbar">
        {statuses.map(s => (
          <button
            key={s.id}
            onClick={() => setFilter(s.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              filter === s.id
                ? 'bg-[#19221f] text-[#f9f8f5] shadow-xs'
                : 'bg-white text-[#55605b] border border-[#e7e2d8] hover:border-[#bd6b46]'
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
            className="bg-white border border-[#e7e2d8] rounded-2xl p-5 shadow-morocco transition-all hover:border-[#ded7cb]"
          >
            <div className="flex flex-col md:flex-row gap-5 items-start">
              <Thumb images={l.images} size={76} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <span className="text-lg font-bold font-serif text-[#19221f] leading-snug">{l.title}</span>
                  {statusBadge(l.status)}
                  {l.isFeatured && (
                    <Badge label="Mis en avant" variant="terracotta" icon={Star} />
                  )}
                </div>

                <div className="text-xs text-[#55605b] font-medium flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                  <span className="font-semibold text-[#bd6b46] font-mono text-sm">{fmt(l.price)}</span>
                  <span>•</span>
                  <span>{l.city}</span>
                  <span>•</span>
                  <span>{l.type}</span>
                  <span>•</span>
                  <span>{l.purpose === 'RENT' ? 'Location' : l.purpose === 'STAY' ? (l.unitCount ? `Séjour · ${l.unitCount} logement${l.unitCount > 1 ? 's' : ''}` : 'Séjour') : 'Vente'}</span>
                  <span>•</span>
                  <span>{relDate(l.createdAt)}</span>
                  <span>•</span>
                  <span className="text-[#19221f] font-semibold">{l._count?.offers || 0} offres</span>
                  <span>,</span>
                  <span className="text-[#19221f] font-semibold">{l._count?.inquiries || 0} demandes</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {l.status !== 'PUBLISHED' && (
                    <Btn small icon={Check} onClick={() => setStatus(l.id, 'PUBLISHED')}>
                      Publier
                    </Btn>
                  )}
                  {l.status === 'PUBLISHED' && (
                    <Btn small danger icon={X} onClick={() => setStatus(l.id, 'UNPUBLISHED')}>
                      Retirer l'annonce
                    </Btn>
                  )}
                  <button
                    onClick={() => toggleFeatured(l.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      l.isFeatured
                        ? 'bg-[#f5ece6] text-[#bd6b46] border-[#e6d0c2] hover:bg-[#eadbd0]'
                        : 'bg-white text-[#55605b] border-[#e7e2d8] hover:border-[#bd6b46]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${l.isFeatured ? 'fill-[#bd6b46] text-[#bd6b46]' : 'text-[#7d8882]'}`} />
                    <span>{l.isFeatured ? 'Mis en avant' : 'Mettre en avant'}</span>
                  </button>
                  <Btn small icon={Pencil} onClick={() => setEditing(editing === `edit-${l.id}` ? null : `edit-${l.id}`)}>
                    {editing === `edit-${l.id}` ? 'Fermer' : 'Modifier'}
                  </Btn>
                  {l.purpose === 'STAY' && (
                    <Btn small icon={CalendarCheck} onClick={() => setEditing(editing === `stay-${l.id}` ? null : `stay-${l.id}`)}>
                      {editing === `stay-${l.id}` ? 'Fermer' : 'Séjour et logements'}
                    </Btn>
                  )}
                </div>
                {needsSableRougeUpdate(l) && <SableRougeUpdate listing={l} token={token} onDone={load} />}
                {editing === `edit-${l.id}` && <ListingEditor key={l.id} listing={l} token={token} onSaved={load} onClose={() => setEditing(null)} />}
                {editing === `stay-${l.id}` && <StayEditor listing={l} token={token} onSaved={load} />}

                <ContactBlock person={l.owner} label="PROPRIÉTAIRE DU BIEN" />
                <OwnerAssign listing={l} token={token} onDone={load} />
              </div>
            </div>
          </motion.div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white border border-[#e7e2d8] rounded-2xl p-12 text-center text-[#7d8882]">
            <Inbox className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#bd6b46]" />
            <p className="text-sm font-medium">Aucune annonce trouvée dans cette catégorie.</p>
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
      <div className="flex items-center justify-center py-20 text-[#55605b] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#bd6b46]" />
        <span>Chargement des demandes client…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>Demandes d'acheteurs & locataires</SectionTitle>

      <div className="space-y-4">
        {data.map(req => (
          <motion.div
            key={req.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#e7e2d8] rounded-2xl p-5 shadow-morocco"
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge
                label={req.purpose === 'RENT' ? 'Location' : 'Achat'}
                variant={req.purpose === 'RENT' ? 'blue' : 'purple'}
              />
              <Badge label={req.type || 'Tout type'} variant="neutral" />
              {statusBadge(req.status)}
              <span className="text-xs text-[#7d8882] ml-auto font-medium">{relDate(req.createdAt)}</span>
            </div>

            <div className="text-sm font-semibold text-[#19221f] mb-2 flex flex-wrap gap-x-4 gap-y-1">
              <span>📍 Ville : <span className="text-[#bd6b46]">{req.city}</span>{req.neighborhood && ` (${req.neighborhood})`}</span>
              {req.maxBudget && <span>💰 Budget max : <span className="font-mono text-[#bd6b46]">{fmt(req.maxBudget)}</span></span>}
              {req.minBedrooms && <span>🛏 Min. {req.minBedrooms} ch.</span>}
            </div>

            <div className="bg-[#fcfaf7] border-l-3 border-[#bd6b46] rounded-r-xl p-3.5 my-3 text-sm text-[#30403a] leading-relaxed italic">
              "{req.description}"
            </div>

            {req.amenities?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {req.amenities.map(a => (
                  <span key={a} className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f0ede6] text-[#55605b]">
                    {a}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 mb-2">
              {req.status === 'ACTIVE' && (
                <Btn small danger icon={X} onClick={() => setStatus(req.id, 'CLOSED')}>
                  Fermer la demande
                </Btn>
              )}
              {req.status !== 'ACTIVE' && (
                <Btn small icon={RefreshCw} onClick={() => setStatus(req.id, 'ACTIVE')}>
                  Réactiver
                </Btn>
              )}
            </div>

            <ContactBlock person={req.requester} label="DEMANDEUR — CONTACT CLIENT" />
          </motion.div>
        ))}

        {data.length === 0 && (
          <div className="bg-white border border-[#e7e2d8] rounded-2xl p-12 text-center text-[#7d8882]">
            <ClipboardList className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#bd6b46]" />
            <p className="text-sm font-medium">Aucune demande soumise pour le moment.</p>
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
      <div className="flex items-center justify-center py-20 text-[#55605b] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#bd6b46]" />
        <span>Chargement des offres d'achat…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>Offres d'achat & location</SectionTitle>

      <div className="space-y-4">
        {data.map(o => (
          <motion.div
            key={o.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#e7e2d8] rounded-2xl p-5 shadow-morocco"
          >
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={o.listing?.images} size={68} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <span className="text-xl font-bold font-mono text-[#bd6b46]">{fmt(o.amount)}</span>
                  {statusBadge(o.status)}
                  <span className="text-xs text-[#7d8882] ml-auto font-medium">{relDate(o.createdAt)}</span>
                </div>

                <div className="text-xs font-semibold text-[#19221f] mb-3">
                  Annonce : {o.listing?.title || 'Bien non disponible'} — {o.listing?.city}
                </div>

                {o.message && (
                  <div className="bg-[#fcfaf7] border-l-3 border-[#bd6b46] rounded-r-xl p-3 my-2 text-xs text-[#30403a] leading-relaxed italic">
                    "{o.message}"
                  </div>
                )}

                {o.conditions && (
                  <div className="text-xs text-[#55605b] mb-2 font-medium">
                    Conditions : <span className="text-[#19221f]">{o.conditions}</span>
                  </div>
                )}

                <div className="text-xs text-[#7d8882] mb-3">
                  Mode de contact préféré : <span className="font-semibold text-[#19221f] uppercase">{o.contactPreference || 'Téléphone'}</span>
                </div>

                {/* Admin Note field */}
                <div className="mb-3">
                  <textarea
                    value={notes[o.id] !== undefined ? notes[o.id] : (o.ownerResponse || '')}
                    onChange={e => setNotes(n => ({ ...n, [o.id]: e.target.value }))}
                    placeholder="Note interne / message à transmettre..."
                    rows={2}
                    className="w-full bg-[#fdfbf7] border border-[#e7e2d8] rounded-xl p-3 text-xs text-[#19221f] focus:outline-none focus:border-[#bd6b46]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {o.status === 'PENDING' && (
                    <>
                      <Btn small icon={Check} onClick={() => updateOffer(o.id, 'ACCEPTED')}>
                        Transmettre (Accepté)
                      </Btn>
                      <Btn small danger icon={X} onClick={() => updateOffer(o.id, 'REJECTED')}>
                        Refuser
                      </Btn>
                    </>
                  )}
                  {o.status !== 'PENDING' && (
                    <Btn small icon={RefreshCw} onClick={() => updateOffer(o.id, 'PENDING')}>
                      Remettre en attente
                    </Btn>
                  )}
                  <button
                    onClick={() => updateOffer(o.id, o.status)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f0ede6] hover:bg-[#e5e0d8] text-[#19221f] border border-[#ded7cb] cursor-pointer"
                  >
                    💾 Enregistrer note
                  </button>
                </div>

                {/* Dual Contact Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <ContactBlock person={o.buyer} label="ACHETEUR / LOCATAIRE" />
                  <ContactBlock person={o.owner} label="PROPRIÉTAIRE DU BIEN" />
                </div>
              </div>
            </div>
          </motion.div>
        ))}

        {data.length === 0 && (
          <div className="bg-white border border-[#e7e2d8] rounded-2xl p-12 text-center text-[#7d8882]">
            <MessageSquareQuote className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#bd6b46]" />
            <p className="text-sm font-medium">Aucune offre soumise pour le moment.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB: BOOKINGS (stays by the night)
══════════════════════════════════════════════════════════════ */
const dayFr = (iso) => new Date(iso).toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const nightsOf = (b) => Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);

const r401 = (err) => /auth|401/i.test(String(err?.message));

function BookingsTab({ token }) {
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
      setLoadError(r401(err) ? 'Session expirée : déconnectez-vous puis reconnectez-vous.' : 'Impossible de charger les réservations. Réessayez.');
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
      setErrors((e) => ({ ...e, [id]: j.error || 'Échec. Réessayez.' }));
      return;
    }
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-[#55605b] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#bd6b46]" />
        <span>Chargement des réservations…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>Réservations de séjours</SectionTitle>
      <p className="-mt-3 mb-6 text-sm text-[#55605b]">Appelez le client, puis confirmez ou refusez. Le client reçoit un e-mail, et les dates confirmées se ferment sur le site.</p>

      <div className="space-y-4">
        {data.map(b => (
          <div key={b.id} className="bg-white border border-[#e7e2d8] rounded-2xl p-5 shadow-morocco">
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={b.listing?.images} size={68} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <span className="text-xl font-bold font-mono text-[#bd6b46]">{fmt(b.total)}</span>
                  {statusBadge(b.status)}
                  <span className="text-xs text-[#7d8882] ml-auto font-medium">{relDate(b.createdAt)}</span>
                </div>
                <div className="text-xs font-semibold text-[#19221f] mb-2">
                  {b.listing?.title || 'Bien non disponible'} — {b.listing?.city}{b.unit && <> · <span className="text-[#bd6b46]">{b.unit.name}</span></>}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#19221f] mb-2">
                  <span><strong>Arrivée</strong> {dayFr(b.checkIn)}</span>
                  <span><strong>Départ</strong> {dayFr(b.checkOut)}</span>
                  <span dir="ltr">{nightsOf(b)} nuit{nightsOf(b) > 1 ? 's' : ''} · {b.guests} pers.</span>
                </div>
                {b.message && (
                  <div className="bg-[#fcfaf7] border-l-3 border-[#bd6b46] rounded-r-xl p-3 my-2 text-xs text-[#30403a] leading-relaxed italic">"{b.message}"</div>
                )}
                <textarea
                  value={notes[b.id] !== undefined ? notes[b.id] : (b.adminNote || '')}
                  onChange={e => setNotes(n => ({ ...n, [b.id]: e.target.value }))}
                  placeholder="Note interne (acompte reçu, heure d’arrivée…)"
                  rows={2}
                  className="w-full bg-[#fdfbf7] border border-[#e7e2d8] rounded-xl p-3 text-xs text-[#19221f] focus:outline-none focus:border-[#bd6b46] mb-3"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {b.status !== 'CONFIRMED' && <Btn small icon={Check} onClick={() => update(b.id, 'CONFIRMED')}>Confirmer</Btn>}
                  {b.status === 'PENDING' && <Btn small danger icon={X} onClick={() => update(b.id, 'DECLINED')}>Refuser</Btn>}
                  {b.status === 'CONFIRMED' && <Btn small danger icon={X} onClick={() => update(b.id, 'CANCELLED')}>Annuler le séjour</Btn>}
                  {b.status !== 'PENDING' && <Btn small icon={RefreshCw} onClick={() => update(b.id, 'PENDING')}>Remettre en attente</Btn>}
                  <button onClick={() => update(b.id, b.status)} className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f0ede6] hover:bg-[#e5e0d8] text-[#19221f] border border-[#ded7cb] cursor-pointer">Enregistrer la note</button>
                </div>
                {errors[b.id] && <p role="alert" className="mt-2 text-sm text-rose-700">{errors[b.id]}</p>}
                <ContactBlock person={{ ...b.guest, phone: b.phone || b.guest?.phone }} label="CLIENT" />
              </div>
            </div>
          </div>
        ))}

        {loadError && <p role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800">{loadError}</p>}

        {data.length === 0 && !loadError && (
          <div className="bg-white border border-[#e7e2d8] rounded-2xl p-12 text-center text-[#7d8882]">
            <CalendarCheck className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#bd6b46]" />
            <p className="text-sm font-medium">Aucune demande de réservation pour le moment.</p>
          </div>
        )}
      </div>
      <ReviewsAdmin token={token} />
    </div>
  );
}

/** Guest reviews, newest first. The team takes a review off the site if it breaks the rules, and can put it back. */
function ReviewsAdmin({ token }) {
  const [data, setData] = useState([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/admin/reviews`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error();
      setData((await r.json()).data || []);
      setError('');
    } catch {
      setError('Impossible de charger les avis.');
    }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const setHidden = async (id, hidden) => {
    const r = await fetch(`${API}/admin/reviews/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ hidden })
    });
    if (r.ok) load(); else setError('Échec. Réessayez.');
  };

  return (
    <div className="mt-10">
      <SectionTitle count={data.length}>Avis des voyageurs</SectionTitle>
      {error && <p role="alert" className="text-sm text-rose-700 mb-3">{error}</p>}
      {data.length === 0 ? (
        <p className="text-sm text-[#7d8882]">Aucun avis pour le moment. Un client peut noter un séjour confirmé une fois la date de départ passée. La note moyenne s’affiche sur le site à partir de 3 avis.</p>
      ) : (
        <div className="space-y-3">
          {data.map(r => (
            <div key={r.id} className={`border border-[#e7e2d8] rounded-2xl p-4 flex flex-col sm:flex-row gap-3 sm:items-start ${r.hidden ? 'bg-[#f0ede6]' : 'bg-white'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-[#bd6b46]" aria-label={`${r.rating} sur 5`}>{'★'.repeat(r.rating)}<span className="text-[#d8d2c6]">{'★'.repeat(5 - r.rating)}</span></span>
                  <strong className="text-[#19221f]">{r.name}</strong>
                  <span className="text-xs text-[#7d8882]">{relDate(r.createdAt)} · {r.listingTitle}{r.room ? ` · ${r.room}` : ''}</span>
                  {r.hidden && <span className="px-2 py-0.5 rounded-full bg-white border border-[#e7e2d8] text-[11px] text-[#55605b]">Retiré du site</span>}
                </div>
                {r.comment && <p className="mt-1.5 text-sm text-[#30403a] whitespace-pre-line" dir="auto">{r.comment}</p>}
                {r.hasIssue && <p className="mt-1.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2" dir="auto"><strong>Problème signalé (privé) :</strong> {r.issueText}</p>}
                {r.ownerReply && <p className="mt-1.5 text-xs text-[#30403a] border-s-2 border-[#19221f] ps-2" dir="auto"><strong>Réponse du propriétaire :</strong> {r.ownerReply}</p>}
              </div>
              {r.hidden
                ? <Btn small icon={Check} onClick={() => setHidden(r.id, false)}>Remettre sur le site</Btn>
                : <Btn small danger icon={X} onClick={() => setHidden(r.id, true)}>Retirer du site</Btn>}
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
      .catch(() => setError('Impossible de charger les propriétaires.'));
  }, [token]);
  const mad = (n) => `${new Intl.NumberFormat('fr-FR').format(n || 0)} MAD`;
  const owners = (data || []).filter((o) => !o.team);
  const teamPlaces = (data || []).filter((o) => o.team).flatMap((o) => o.places);

  return (
    <div dir="ltr">
      <SectionTitle count={owners.length}>Propriétaires d’hôtels et de résidences</SectionTitle>
      <p className="text-sm text-[#55605b] mb-5 max-w-2xl">Chaque propriétaire a son propre espace sur <strong>/espace-proprietaire</strong> : réservations, revenus, calendrier et avis de ses établissements seulement. Pour en ajouter un, ouvrez « Annonces », choisissez l’hôtel puis « Propriétaire » : il reçoit un e-mail pour choisir son mot de passe. Chiffres du mois en cours, séjours confirmés comptés à la date d’arrivée.</p>
      {error && <p role="alert" className="text-sm text-rose-700 mb-3">{error}</p>}
      {!data && !error && <Loader2 className="w-6 h-6 animate-spin text-[#bd6b46]" />}
      {data && owners.length === 0 && <p className="text-sm text-[#7d8882] mb-6">Aucun propriétaire pour le moment.</p>}
      <div className="space-y-4">
        {owners.map((o) => (
          <div key={o.id} className="bg-white border border-[#e7e2d8] rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <strong className="text-[#19221f]">{o.name}</strong>
                <p className="text-xs text-[#7d8882]">{o.email}{o.phone ? ` · ${o.phone}` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-[#f6f3ed] text-[#19221f]"><strong>{mad(o.revenueThisMonth)}</strong> ce mois</span>
                {o.pending > 0 && <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900">{o.pending} en attente</span>}
                {o.openProblems > 0 && <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-900">{o.openProblems} problème{o.openProblems > 1 ? 's' : ''} sans réponse</span>}
              </div>
            </div>
            <PlacesTable places={o.places} mad={mad} />
          </div>
        ))}
      </div>
      {teamPlaces.length > 0 && (
        <div className="mt-8">
          <SectionTitle count={teamPlaces.length}>Établissements sans propriétaire</SectionTitle>
          <p className="text-sm text-[#55605b] mb-3">Gérés par l’équipe Atlassi. Ajoutez un propriétaire depuis « Annonces » pour lui ouvrir son espace.</p>
          <div className="bg-white border border-[#e7e2d8] rounded-2xl p-4"><PlacesTable places={teamPlaces} mad={mad} /></div>
        </div>
      )}
    </div>
  );
}

function PlacesTable({ places, mad }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs min-w-[520px]">
        <thead>
          <tr className="text-[#7d8882] text-start">
            <th className="font-medium pb-2 text-start">Établissement</th><th className="font-medium pb-2 text-start">Logements</th><th className="font-medium pb-2 text-end">Ce mois</th><th className="font-medium pb-2 text-end">En attente</th><th className="font-medium pb-2 text-end">Avis</th>
          </tr>
        </thead>
        <tbody>
          {places.map((p) => (
            <tr key={p.id} className="border-t border-[#efeae1]">
              <td className="py-2 pe-2 text-[#19221f] font-semibold">{p.title}{p.status !== 'PUBLISHED' && <span className="ms-1.5 font-normal text-[#7d8882]">(hors ligne)</span>}</td>
              <td className="py-2">{p.rooms || 1}</td>
              <td className="py-2 text-end">{mad(p.revenueThisMonth)}</td>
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
      <div className="flex items-center justify-center py-20 text-[#55605b] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#bd6b46]" />
        <span>Chargement des messages de contact…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>Demandes de contact & messages</SectionTitle>

      <div className="space-y-4">
        {data.map(c => (
          <motion.div
            key={c.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`bg-white border rounded-2xl p-5 shadow-morocco ${
              c.status === 'UNREAD' ? 'border-amber-300 ring-2 ring-amber-100' : 'border-[#e7e2d8]'
            }`}
          >
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={c.listing?.images} size={60} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-base font-bold font-serif text-[#19221f]">
                    {c.listing?.title || 'Bien non spécifié'}
                  </span>
                  {statusBadge(c.status)}
                  <span className="text-xs text-[#7d8882] ml-auto font-medium">{relDate(c.createdAt)}</span>
                </div>

                <div className="bg-[#fcfaf7] border-l-3 border-[#bd6b46] rounded-r-xl p-3.5 my-2 text-xs text-[#30403a] leading-relaxed">
                  "{c.message}"
                </div>

                <div className="mb-3">
                  <textarea
                    value={notes[c.id] !== undefined ? notes[c.id] : (c.adminNote || '')}
                    onChange={e => setNotes(n => ({ ...n, [c.id]: e.target.value }))}
                    placeholder="Note interne d'accompagnement…"
                    rows={2}
                    className="w-full bg-[#fdfbf7] border border-[#e7e2d8] rounded-xl p-3 text-xs text-[#19221f] focus:outline-none focus:border-[#bd6b46]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {c.status === 'UNREAD' && (
                    <Btn small icon={Check} onClick={() => update(c.id, 'READ')}>
                      Marquer comme lu
                    </Btn>
                  )}
                  <button
                    onClick={() => update(c.id, c.status)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#f0ede6] hover:bg-[#e5e0d8] text-[#19221f] border border-[#ded7cb] cursor-pointer"
                  >
                    💾 Enregistrer note
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <ContactBlock person={c.sender} label="EXPÉDITEUR DU MESSAGE" />
                  <ContactBlock person={c.recipient} label="DESTINATAIRE (PROPRIÉTAIRE)" />
                </div>
              </div>
            </div>
          </motion.div>
        ))}

        {data.length === 0 && (
          <div className="bg-white border border-[#e7e2d8] rounded-2xl p-12 text-center text-[#7d8882]">
            <Mail className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#bd6b46]" />
            <p className="text-sm font-medium">Aucun message de contact enregistré.</p>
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
      <div className="flex items-center justify-center py-20 text-[#55605b] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#bd6b46]" />
        <span>Chargement des utilisateurs inscrits…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>Utilisateurs & Membres</SectionTitle>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.map(u => (
          <motion.div
            key={u.id}
            layout
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white border border-[#e7e2d8] rounded-2xl p-5 shadow-morocco flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#19221f] to-[#bd6b46] text-white flex items-center justify-center font-bold text-lg shadow-xs flex-shrink-0">
                  {u.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-[#19221f] truncate">{u.name}</div>
                  <div className="text-xs text-[#7d8882]">Inscrit {relDate(u.createdAt)}</div>
                </div>
                {u.phoneVerified && (
                  <Badge label="Vérifié" variant="green" icon={CheckCircle2} />
                )}
              </div>

              <div className="space-y-1.5 mb-4">
                <ContactPill icon={Mail} value={u.email} href={`mailto:${u.email}`} />
                <ContactPill icon={Phone} value={u.phone} href={`tel:${u.phone}`} />
              </div>
            </div>

            <div className="pt-3 border-t border-[#f0ede6] flex items-center justify-between text-xs text-[#55605b] font-medium">
              <span>🏠 {u.listingsCount || 0} annonces</span>
              <span>📋 {u.requestsCount || 0} demandes</span>
              <span>💬 {u.offersCount || 0} offres</span>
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
        j = { error: text || `Erreur serveur (HTTP ${r.status})` };
      }
      if (!r.ok) {
        setError(j.error || 'Identifiants incorrects.');
        setLoading(false);
        return;
      }
      if (j.data?.user?.role !== 'ADMIN') {
        setError('Accès réservé exclusivement aux administrateurs Atlassi.');
        setLoading(false);
        return;
      }
      onLogin(j.data.token, j.data.user);
    } catch (err) {
      setError(err.message || 'Impossible de joindre le serveur.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f9f8f5] flex items-center justify-center p-4 font-sans text-[#19221f]">
      <div className="w-full max-w-md">
        {/* Editorial Brand Header */}
        <div className="text-center mb-8">
          <a href="/" className="inline-flex items-center gap-1.5 group select-none">
            <span className="text-3xl font-bold tracking-tighter text-[#19221f] font-serif">
              atlassi
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#bd6b46] inline-block" />
          </a>
          <div className="text-xs uppercase tracking-widest text-[#7d8882] font-semibold mt-2">
            Console d'Administration
          </div>
        </div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-[#e7e2d8] rounded-3xl p-8 shadow-morocco"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-[#f5ece6] text-[#bd6b46] rounded-2xl">
              <ShieldCheck className="w-6 h-6 stroke-1.5" />
            </div>
            <div>
              <h1 className="text-lg font-bold font-serif text-[#19221f]">Accès Administrateur</h1>
              <p className="text-xs text-[#7d8882]">Veuillez vous authentifier pour continuer</p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#55605b] mb-1.5">
                Adresse e-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-[#fcfaf7] border border-[#e7e2d8] rounded-xl text-sm text-[#19221f] focus:outline-none focus:border-[#bd6b46] transition-colors"
                placeholder="admin@atlassi.ma"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#55605b] mb-1.5">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-[#fcfaf7] border border-[#e7e2d8] rounded-xl text-sm text-[#19221f] focus:outline-none focus:border-[#bd6b46] transition-colors"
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
              className="w-full py-3 px-4 bg-[#19221f] hover:bg-[#2c3a35] text-[#f9f8f5] font-semibold text-sm rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#bd6b46]" />
                  <span>Connexion en cours…</span>
                </>
              ) : (
                <span>Se connecter</span>
              )}
            </button>
          </form>

          <p className="text-center text-[11px] text-[#7d8882] mt-6">
            Accès sécurisé réservé à l'équipe Atlassi Maroc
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
  { id: 'publish', label: 'Publier un bien', icon: FilePlus2 },
  { id: 'listings', label: 'Annonces', icon: Building2 },
  { id: 'requests', label: 'Demandes', icon: ClipboardList },
  { id: 'bookings', label: 'Réservations', icon: CalendarCheck },
  { id: 'owners', label: 'Propriétaires', icon: KeyRound },
  { id: 'offers', label: 'Offres', icon: MessageSquareQuote },
  { id: 'contacts', label: 'Messages', icon: Mail },
  { id: 'users', label: 'Utilisateurs', icon: Users },
];

function Dashboard({ token, admin, onLogout }) {
  const [tab, setTab] = useState('publish');
  const [stats, setStats] = useState(null);
  const { isRtl } = useLanguage();

  const loadStats = useCallback(() => {
    fetch(`${API}/admin/stats`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(j => setStats(j.data))
      .catch(() => {});
  }, [token]);

  useEffect(() => { loadStats(); }, [loadStats]);

  return (
    <div className="min-h-screen bg-[#f9f8f5] text-[#19221f] font-sans antialiased">
      {/* Editorial Navbar Header */}
      <header className="sticky top-0 z-40 w-full bg-[#f9f8f5]/92 backdrop-blur-md border-b border-[#e5e0d8] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Brand & Admin Badge */}
          <div className="flex items-center gap-3">
            <a href="/" className="flex items-center gap-1.5 group select-none">
              <span className="text-2xl font-bold tracking-tighter text-[#19221f] font-serif transition-colors group-hover:text-[#bd6b46]">
                atlassi
              </span>
              <span className="w-2 h-2 rounded-full bg-[#bd6b46] inline-block" />
            </a>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase bg-[#19221f] text-[#f9f8f5]">
              <ShieldCheck className="w-3 h-3 text-[#bd6b46]" /> Admin
            </span>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-3">
            <LanguageToggle className="hidden sm:inline-flex" />

            <div className="flex items-center gap-2 pl-3 border-l border-[#e5e0d8]">
              <div className="hidden md:block text-right">
                <div className="text-xs font-bold text-[#19221f]">{admin.name}</div>
                <div className="text-[10px] text-[#7d8882]">Administrateur</div>
              </div>
              <button
                onClick={onLogout}
                title="Déconnexion"
                className="p-2 rounded-xl border border-[#e5e0d8] bg-white hover:bg-[#f0ede6] text-[#55605b] hover:text-rose-700 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4 stroke-1.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Admin Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Summary Stat Cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-8">
            <StatCard
              label="À valider"
              value={stats.pendingListings}
              sub="Annonces clients en attente"
              accentColor="bg-amber-50 text-amber-800"
              icon={AlertCircle}
            />
            <StatCard
              label="Annonces"
              value={stats.publishedListings}
              sub={`/ ${stats.totalListings} au total`}
              accentColor="bg-emerald-50 text-emerald-700"
              icon={Building2}
            />
            <StatCard
              label="Demandes Actives"
              value={stats.activeRequests}
              sub={`/ ${stats.totalRequests} au total`}
              accentColor="bg-sky-50 text-sky-700"
              icon={ClipboardList}
            />
            <StatCard
              label="Offres en attente"
              value={stats.pendingOffers}
              sub={`/ ${stats.totalOffers} au total`}
              accentColor="bg-amber-50 text-amber-800"
              icon={MessageSquareQuote}
            />
            <StatCard
              label="Messages non lus"
              value={stats.unreadContacts}
              sub={`/ ${stats.totalContacts} au total`}
              accentColor="bg-rose-50 text-rose-700"
              icon={Mail}
            />
            <StatCard
              label="Membres Inscrits"
              value={stats.totalUsers}
              sub="Comptes clients"
              accentColor="bg-[#f5ece6] text-[#bd6b46]"
              icon={Users}
            />
          </div>
        )}

        {/* Tab Navigation Pill Bar */}
        <div className="bg-[#f0ede6] p-1.5 rounded-2xl flex gap-1 sm:gap-2 mb-8 overflow-x-auto border border-[#e5e0d8] custom-scrollbar">
          {TABS.map(t => {
            const Icon = t.icon;
            const pending = t.id === 'listings' ? (stats?.pendingListings || 0) : t.id === 'bookings' ? (stats?.pendingBookings || 0) : 0;
            const count =
              t.id === 'listings' ? (pending > 0 ? pending : stats?.totalListings) :
              t.id === 'requests' ? stats?.totalRequests :
              t.id === 'bookings' ? (pending > 0 ? pending : stats?.totalBookings) :
              t.id === 'offers' ? stats?.totalOffers :
              t.id === 'contacts' ? stats?.totalContacts :
              t.id === 'users' ? stats?.totalUsers : null;
            const countHighlight = (t.id === 'listings' || t.id === 'bookings') && pending > 0;

            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                  tab === t.id
                    ? 'bg-[#19221f] text-[#f9f8f5] shadow-sm'
                    : 'text-[#55605b] hover:text-[#19221f] hover:bg-white/60'
                }`}
              >
                <Icon className="w-4 h-4 stroke-1.5" />
                <span>{t.label}</span>
                {count != null && (
                  <span
                    title={countHighlight ? (t.id === 'bookings' ? `${pending} réservation(s) à confirmer` : `${pending} annonce(s) en attente de validation`) : undefined}
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      countHighlight
                        ? 'bg-amber-400 text-amber-950 ring-2 ring-amber-200 animate-pulse'
                        : tab === t.id ? 'bg-[#bd6b46] text-white' : 'bg-[#e5e0d8] text-[#55605b]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Tab View */}
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {tab === 'publish' && <PublishTab token={token} />}
            {tab === 'listings' && <ListingsTab token={token} />}
            {tab === 'requests' && <RequestsTab token={token} />}
            {tab === 'bookings' && <BookingsTab token={token} />}
            {tab === 'owners' && <OwnersTab token={token} />}
            {tab === 'offers' && <OffersTab token={token} />}
            {tab === 'contacts' && <ContactsTab token={token} />}
            {tab === 'users' && <UsersTab token={token} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   ROOT ADMIN PAGE COMPONENT
══════════════════════════════════════════════════════════════ */
export default function AdminPage() {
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
