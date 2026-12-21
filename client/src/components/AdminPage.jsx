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
  KeyRound,
  Loader2,
  Bell,
  LayoutDashboard,
  Plus
} from 'lucide-react';
import { LeatherShell } from './dash/Leather';
import { AdminHome } from './AdminHome';
import { Logo } from './Logo';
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
    terracotta: 'bg-[#f5ece6] text-[#9a4f28] border-[#e8d2c4]',
    neutral: 'bg-[#f0ede6] text-[#5c4f45] border-[#ded7cb]',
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
          : 'bg-white/80 hover:bg-white text-[#2a211c] border border-[#e5e0d8] hover:border-[#9a4f28] shadow-2xs'
      }`}
    >
      {Icon && <Icon className={`w-3.5 h-3.5 ${copied ? 'text-emerald-600' : 'text-[#9a4f28]'}`} />}
      <span>{copied ? 'Copié !' : value}</span>
      {!href && <Copy className="w-3 h-3 text-[#6f6055] opacity-60 ml-0.5" />}
    </a>
  );
};

/* ─── Confidential Owner/Requester Block ─────────────────────── */
const ContactBlock = ({ person, label = 'CONTACT CONFIDENTIEL' }) => {
  if (!person) return null;
  return (
    <div className="bg-[#fcfaf7] border border-[#e0d6c9] rounded-xl p-3.5 mt-3 shadow-2xs">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#9a4f28] tracking-wider uppercase mb-2">
        <Lock className="w-3 h-3" />
        <span>🔒 {label}</span>
      </div>
      <div className="font-semibold text-sm text-[#2a211c] mb-2">{person.name}</div>
      <div className="flex flex-wrap gap-2">
        <ContactPill icon={Mail} value={person.email} href={`mailto:${person.email}`} label="Envoyer un e-mail" />
        <ContactPill icon={Phone} value={person.phone} href={`tel:${person.phone}`} label="Appeler" />
      </div>
    </div>
  );
};

/* ─── Section Header ───────────────────────────────────────── */
const SectionTitle = ({ children, count, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
    <div className="flex items-baseline gap-3">
      <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#2a211c] tracking-tight">{children}</h2>
      {count != null && (
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#f0ede6] text-[#5c4f45] border border-[#ded7cb]">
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
    className={danger ? 'lx-btn-danger' : 'lx-btn'}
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
        <div className="w-full h-full flex items-center justify-center text-[#6f6055]">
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
    className: 'w-full bg-[#fdfbf7] border border-[#e0d6c9] rounded-xl px-3 py-2 text-xs text-[#2a211c] focus:outline-none focus:border-[#9a4f28]'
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
        className="mt-2 lx-btn-paper"
      >
        <UserCheck className="w-3.5 h-3.5" /> {listing.owner ? 'Changer le propriétaire' : 'Attribuer un propriétaire'}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 bg-[#fcfaf7] border border-[#e0d6c9] rounded-xl p-3 space-y-2">
      <p className="text-[11px] font-semibold text-[#5c4f45]">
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
          className="lx-btn-paper"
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
      <div className="flex items-center justify-center py-20 text-[#5c4f45] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#9a4f28]" />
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
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6f6055]" />
            <input
              type="text"
              placeholder="Rechercher annonce, ville, nom…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#e0d6c9] rounded-xl text-xs text-[#2a211c] placeholder:text-[#6f6055] focus:outline-none focus:border-[#9a4f28]"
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
                ? 'bg-[#33281f] text-[#fbeedf] shadow-xs'
                : 'bg-white text-[#5c4f45] border border-[#e0d6c9] hover:border-[#9a4f28]'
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
            className="lx-card p-5 transition-all hover:border-[#ded7cb]"
          >
            <div className="flex flex-col md:flex-row gap-5 items-start">
              <Thumb images={l.images} size={76} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <span className="text-lg font-bold font-serif text-[#2a211c] leading-snug">{l.title}</span>
                  {statusBadge(l.status)}
                  {l.isFeatured && (
                    <Badge label="Mis en avant" variant="terracotta" icon={Star} />
                  )}
                </div>

                <div className="text-xs text-[#5c4f45] font-medium flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
                  <span className="font-semibold text-[#9a4f28] font-mono text-sm">{fmt(l.price)}</span>
                  <span>•</span>
                  <span>{l.city}</span>
                  <span>•</span>
                  <span>{l.type}</span>
                  <span>•</span>
                  <span>{l.purpose === 'RENT' ? 'Location' : l.purpose === 'STAY' ? (l.unitCount ? `Séjour · ${l.unitCount} logement${l.unitCount > 1 ? 's' : ''}` : 'Séjour') : 'Vente'}</span>
                  <span>•</span>
                  <span>{relDate(l.createdAt)}</span>
                  <span>•</span>
                  <span className="text-[#2a211c] font-semibold">{l._count?.offers || 0} offres</span>
                  <span>,</span>
                  <span className="text-[#2a211c] font-semibold">{l._count?.inquiries || 0} demandes</span>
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
                        ? 'bg-[#f5ece6] text-[#9a4f28] border-[#e6d0c2] hover:bg-[#eadbd0]'
                        : 'bg-white text-[#5c4f45] border-[#e0d6c9] hover:border-[#9a4f28]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${l.isFeatured ? 'fill-[#9a4f28] text-[#9a4f28]' : 'text-[#6f6055]'}`} />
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
          <div className="lx-card p-12 text-center text-[#6f6055]">
            <Inbox className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#9a4f28]" />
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
      <div className="flex items-center justify-center py-20 text-[#5c4f45] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#9a4f28]" />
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
            className="lx-card p-5"
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge
                label={req.purpose === 'RENT' ? 'Location' : 'Achat'}
                variant={req.purpose === 'RENT' ? 'blue' : 'purple'}
              />
              <Badge label={req.type || 'Tout type'} variant="neutral" />
              {statusBadge(req.status)}
              <span className="text-xs text-[#6f6055] ml-auto font-medium">{relDate(req.createdAt)}</span>
            </div>

            <div className="text-sm font-semibold text-[#2a211c] mb-2 flex flex-wrap gap-x-4 gap-y-1">
              <span>📍 Ville : <span className="text-[#9a4f28]">{req.city}</span>{req.neighborhood && ` (${req.neighborhood})`}</span>
              {req.maxBudget && <span>💰 Budget max : <span className="font-mono text-[#9a4f28]">{fmt(req.maxBudget)}</span></span>}
              {req.minBedrooms && <span>🛏 Min. {req.minBedrooms} ch.</span>}
            </div>

            <div className="bg-[#fcfaf7] border-l-3 border-[#9a4f28] rounded-r-xl p-3.5 my-3 text-sm text-[#453930] leading-relaxed italic">
              "{req.description}"
            </div>

            {req.amenities?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {req.amenities.map(a => (
                  <span key={a} className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f0ede6] text-[#5c4f45]">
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
          <div className="lx-card p-12 text-center text-[#6f6055]">
            <ClipboardList className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#9a4f28]" />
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
      <div className="flex items-center justify-center py-20 text-[#5c4f45] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#9a4f28]" />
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
            className="lx-card p-5"
          >
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={o.listing?.images} size={68} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <span className="text-xl font-bold font-mono text-[#9a4f28]">{fmt(o.amount)}</span>
                  {statusBadge(o.status)}
                  <span className="text-xs text-[#6f6055] ml-auto font-medium">{relDate(o.createdAt)}</span>
                </div>

                <div className="text-xs font-semibold text-[#2a211c] mb-3">
                  Annonce : {o.listing?.title || 'Bien non disponible'} — {o.listing?.city}
                </div>

                {o.message && (
                  <div className="bg-[#fcfaf7] border-l-3 border-[#9a4f28] rounded-r-xl p-3 my-2 text-xs text-[#453930] leading-relaxed italic">
                    "{o.message}"
                  </div>
                )}

                {o.conditions && (
                  <div className="text-xs text-[#5c4f45] mb-2 font-medium">
                    Conditions : <span className="text-[#2a211c]">{o.conditions}</span>
                  </div>
                )}

                <div className="text-xs text-[#6f6055] mb-3">
                  Mode de contact préféré : <span className="font-semibold text-[#2a211c] uppercase">{o.contactPreference || 'Téléphone'}</span>
                </div>

                {/* Admin Note field */}
                <div className="mb-3">
                  <textarea
                    value={notes[o.id] !== undefined ? notes[o.id] : (o.ownerResponse || '')}
                    onChange={e => setNotes(n => ({ ...n, [o.id]: e.target.value }))}
                    placeholder="Note interne / message à transmettre..."
                    rows={2}
                    className="w-full bg-[#fdfbf7] border border-[#e0d6c9] rounded-xl p-3 text-xs text-[#2a211c] focus:outline-none focus:border-[#9a4f28]"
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
                    className="lx-btn-paper"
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
          <div className="lx-card p-12 text-center text-[#6f6055]">
            <MessageSquareQuote className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#9a4f28]" />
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
      <div className="flex items-center justify-center py-20 text-[#5c4f45] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#9a4f28]" />
        <span>Chargement des réservations…</span>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle count={data.length}>Réservations de séjours</SectionTitle>
      <p className="-mt-3 mb-6 text-sm text-[#5c4f45]">Appelez le client, puis confirmez ou refusez. Le client reçoit un e-mail, et les dates confirmées se ferment sur le site.</p>

      <div className="space-y-4">
        {data.map(b => (
          <div key={b.id} className="lx-card p-5">
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={b.listing?.images} size={68} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <span className="text-xl font-bold font-mono text-[#9a4f28]">{fmt(b.total)}</span>
                  {statusBadge(b.status)}
                  <span className="text-xs text-[#6f6055] ml-auto font-medium">{relDate(b.createdAt)}</span>
                </div>
                <div className="text-xs font-semibold text-[#2a211c] mb-2">
                  {b.listing?.title || 'Bien non disponible'} — {b.listing?.city}{b.unit && <> · <span className="text-[#9a4f28]">{b.unit.name}</span></>}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#2a211c] mb-2">
                  <span><strong>Arrivée</strong> {dayFr(b.checkIn)}</span>
                  <span><strong>Départ</strong> {dayFr(b.checkOut)}</span>
                  <span dir="ltr">{nightsOf(b)} nuit{nightsOf(b) > 1 ? 's' : ''} · {b.guests} pers.</span>
                </div>
                {b.message && (
                  <div className="bg-[#fcfaf7] border-l-3 border-[#9a4f28] rounded-r-xl p-3 my-2 text-xs text-[#453930] leading-relaxed italic">"{b.message}"</div>
                )}
                <textarea
                  value={notes[b.id] !== undefined ? notes[b.id] : (b.adminNote || '')}
                  onChange={e => setNotes(n => ({ ...n, [b.id]: e.target.value }))}
                  placeholder="Note interne (acompte reçu, heure d’arrivée…)"
                  rows={2}
                  className="w-full bg-[#fdfbf7] border border-[#e0d6c9] rounded-xl p-3 text-xs text-[#2a211c] focus:outline-none focus:border-[#9a4f28] mb-3"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {b.status !== 'CONFIRMED' && <Btn small icon={Check} onClick={() => update(b.id, 'CONFIRMED')}>Confirmer</Btn>}
                  {b.status === 'PENDING' && <Btn small danger icon={X} onClick={() => update(b.id, 'DECLINED')}>Refuser</Btn>}
                  {b.status === 'CONFIRMED' && <Btn small danger icon={X} onClick={() => update(b.id, 'CANCELLED')}>Annuler le séjour</Btn>}
                  {b.status !== 'PENDING' && <Btn small icon={RefreshCw} onClick={() => update(b.id, 'PENDING')}>Remettre en attente</Btn>}
                  <button onClick={() => update(b.id, b.status)} className="lx-btn-paper">Enregistrer la note</button>
                </div>
                {errors[b.id] && <p role="alert" className="mt-2 text-sm text-rose-700">{errors[b.id]}</p>}
                <ContactBlock person={{ ...b.guest, phone: b.phone || b.guest?.phone }} label="CLIENT" />
              </div>
            </div>
          </div>
        ))}

        {loadError && <p role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800">{loadError}</p>}

        {data.length === 0 && !loadError && (
          <div className="lx-card p-12 text-center text-[#6f6055]">
            <CalendarCheck className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#9a4f28]" />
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
        <p className="text-sm text-[#6f6055]">Aucun avis pour le moment. Un client peut noter un séjour confirmé une fois la date de départ passée. La note moyenne s’affiche sur le site à partir de 3 avis.</p>
      ) : (
        <div className="space-y-3">
          {data.map(r => (
            <div key={r.id} className={`border border-[#e0d6c9] rounded-2xl p-4 flex flex-col sm:flex-row gap-3 sm:items-start ${r.hidden ? 'bg-[#f0ede6]' : 'bg-white'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-[#9a4f28]" aria-label={`${r.rating} sur 5`}>{'★'.repeat(r.rating)}<span className="text-[#d8d2c6]">{'★'.repeat(5 - r.rating)}</span></span>
                  <strong className="text-[#2a211c]">{r.name}</strong>
                  <span className="text-xs text-[#6f6055]">{relDate(r.createdAt)} · {r.listingTitle}{r.room ? ` · ${r.room}` : ''}</span>
                  {r.hidden && <span className="px-2 py-0.5 rounded-full bg-white border border-[#e0d6c9] text-[11px] text-[#5c4f45]">Retiré du site</span>}
                </div>
                {r.comment && <p className="mt-1.5 text-sm text-[#453930] whitespace-pre-line" dir="auto">{r.comment}</p>}
                {r.hasIssue && <p className="mt-1.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2" dir="auto"><strong>Problème signalé (privé) :</strong> {r.issueText}</p>}
                {r.ownerReply && <p className="mt-1.5 text-xs text-[#453930] border-s-2 border-[#2a211c] ps-2" dir="auto"><strong>Réponse du propriétaire :</strong> {r.ownerReply}</p>}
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
      <p className="text-sm text-[#5c4f45] mb-5 max-w-2xl">Chaque propriétaire a son propre espace sur <strong>/espace-proprietaire</strong> : réservations, revenus, calendrier et avis de ses établissements seulement. Pour en ajouter un, ouvrez « Annonces », choisissez l’hôtel puis « Propriétaire » : il reçoit un e-mail pour choisir son mot de passe. Chiffres du mois en cours, séjours confirmés comptés à la date d’arrivée.</p>
      {error && <p role="alert" className="text-sm text-rose-700 mb-3">{error}</p>}
      {!data && !error && <Loader2 className="w-6 h-6 animate-spin text-[#9a4f28]" />}
      {data && owners.length === 0 && <p className="text-sm text-[#6f6055] mb-6">Aucun propriétaire pour le moment.</p>}
      <div className="space-y-4">
        {owners.map((o) => (
          <div key={o.id} className="lx-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <strong className="text-[#2a211c]">{o.name}</strong>
                <p className="text-xs text-[#6f6055]">{o.email}{o.phone ? ` · ${o.phone}` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-[#f6f3ed] text-[#2a211c]"><strong>{mad(o.revenueThisMonth)}</strong> ce mois</span>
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
          <p className="text-sm text-[#5c4f45] mb-3">Gérés par l’équipe Atlassi. Ajoutez un propriétaire depuis « Annonces » pour lui ouvrir son espace.</p>
          <div className="lx-card p-4"><PlacesTable places={teamPlaces} mad={mad} /></div>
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
          <tr className="text-[#6f6055] text-start">
            <th className="font-medium pb-2 text-start">Établissement</th><th className="font-medium pb-2 text-start">Logements</th><th className="font-medium pb-2 text-end">Ce mois</th><th className="font-medium pb-2 text-end">En attente</th><th className="font-medium pb-2 text-end">Avis</th>
          </tr>
        </thead>
        <tbody>
          {places.map((p) => (
            <tr key={p.id} className="border-t border-[#efeae1]">
              <td className="py-2 pe-2 text-[#2a211c] font-semibold">{p.title}{p.status !== 'PUBLISHED' && <span className="ms-1.5 font-normal text-[#6f6055]">(hors ligne)</span>}</td>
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
      <div className="flex items-center justify-center py-20 text-[#5c4f45] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#9a4f28]" />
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
            className={`bg-white border rounded-2xl p-5 ${
              c.status === 'UNREAD' ? 'border-amber-300 ring-2 ring-amber-100' : 'border-[#e0d6c9]'
            }`}
          >
            <div className="flex flex-col md:flex-row gap-4 items-start">
              <Thumb images={c.listing?.images} size={60} />
              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-base font-bold font-serif text-[#2a211c]">
                    {c.listing?.title || 'Bien non spécifié'}
                  </span>
                  {statusBadge(c.status)}
                  <span className="text-xs text-[#6f6055] ml-auto font-medium">{relDate(c.createdAt)}</span>
                </div>

                <div className="bg-[#fcfaf7] border-l-3 border-[#9a4f28] rounded-r-xl p-3.5 my-2 text-xs text-[#453930] leading-relaxed">
                  "{c.message}"
                </div>

                <div className="mb-3">
                  <textarea
                    value={notes[c.id] !== undefined ? notes[c.id] : (c.adminNote || '')}
                    onChange={e => setNotes(n => ({ ...n, [c.id]: e.target.value }))}
                    placeholder="Note interne d'accompagnement…"
                    rows={2}
                    className="w-full bg-[#fdfbf7] border border-[#e0d6c9] rounded-xl p-3 text-xs text-[#2a211c] focus:outline-none focus:border-[#9a4f28]"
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
                    className="lx-btn-paper"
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
          <div className="lx-card p-12 text-center text-[#6f6055]">
            <Mail className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#9a4f28]" />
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
      <div className="flex items-center justify-center py-20 text-[#5c4f45] gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#9a4f28]" />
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
            className="lx-card p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2a211c] to-[#9a4f28] text-white flex items-center justify-center font-bold text-lg shadow-xs flex-shrink-0">
                  {u.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-[#2a211c] truncate">{u.name}</div>
                  <div className="text-xs text-[#6f6055]">Inscrit {relDate(u.createdAt)}</div>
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

            <div className="pt-3 border-t border-[#f0ede6] flex items-center justify-between text-xs text-[#5c4f45] font-medium">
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
    <div className="lx flex items-center justify-center p-4 font-sans text-[#2a211c]">
      <div className="w-full max-w-md">
        {/* Editorial Brand Header */}
        <div className="text-center mb-8">
          <a href="/" className="inline-flex items-center gap-1.5 group select-none">
            <span className="text-3xl font-bold tracking-tighter text-[#2a211c] font-serif">
              atlassi
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#9a4f28] inline-block" />
          </a>
          <div className="text-xs uppercase tracking-widest text-[#6f6055] font-semibold mt-2">
            Console d'Administration
          </div>
        </div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="lx-card p-8"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-[#f5ece6] text-[#9a4f28] rounded-2xl">
              <ShieldCheck className="w-6 h-6 stroke-1.5" />
            </div>
            <div>
              <h1 className="text-lg font-bold font-serif text-[#2a211c]">Accès Administrateur</h1>
              <p className="text-xs text-[#6f6055]">Veuillez vous authentifier pour continuer</p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5c4f45] mb-1.5">
                Adresse e-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-[#fcfaf7] border border-[#e0d6c9] rounded-xl text-sm text-[#2a211c] focus:outline-none focus:border-[#9a4f28] transition-colors"
                placeholder="admin@atlassi.ma"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5c4f45] mb-1.5">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-[#fcfaf7] border border-[#e0d6c9] rounded-xl text-sm text-[#2a211c] focus:outline-none focus:border-[#9a4f28] transition-colors"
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
              className="w-full py-3 px-4 lx-btn font-semibold text-sm rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#9a4f28]" />
                  <span>Connexion en cours…</span>
                </>
              ) : (
                <span>Se connecter</span>
              )}
            </button>
          </form>

          <p className="text-center text-[11px] text-[#6f6055] mt-6">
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
  { id: 'home', label: 'Tableau de bord', short: 'Accueil', icon: LayoutDashboard },
  { id: 'listings', label: 'Annonces', icon: Building2 },
  { id: 'bookings', label: 'Réservations', short: 'Séjours', icon: CalendarCheck },
  { id: 'publish', label: 'Publier un bien', short: 'Publier', icon: FilePlus2 },
  { id: 'contacts', label: 'Messages', icon: Mail },
  { id: 'requests', label: 'Demandes', icon: ClipboardList },
  { id: 'offers', label: 'Offres', icon: MessageSquareQuote },
  { id: 'owners', label: 'Propriétaires', icon: KeyRound },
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
    window.history.replaceState(null, '', `/admin#${id}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const waiting = {
    listings: stats?.pendingListings, bookings: stats?.pendingBookings, contacts: stats?.unreadContacts,
    offers: stats?.pendingOffers, requests: stats?.activeRequests
  };
  const items = TABS.map((t) => ({ ...t, count: waiting[t.id] || 0, alert: ['bookings', 'contacts', 'listings'].includes(t.id) }));
  const pending = waiting.bookings || 0;

  return (
    <LeatherShell
      items={items}
      active={tab}
      onSelect={open}
      label="Administration"
      menuLabel="Menu"
      closeLabel="Fermer le menu"
      barItems={['home', 'listings', 'bookings', 'publish']}
      title={TABS.find((t) => t.id === tab).label}
      subtitle={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
      brand={<a href="/" aria-label="Voir le site"><Logo light /></a>}
      actions={(
        <>
          <button type="button" onClick={() => open('bookings')} aria-label={pending ? `${pending} réservation(s) à confirmer` : 'Réservations'} className="lx-btn-paper relative !px-2.5 !min-h-10">
            <Bell className="w-4.5 h-4.5" aria-hidden="true" />
            {pending > 0 && <span className="absolute -top-1 -end-1 w-3 h-3 rounded-full bg-[#c22f24] ring-2 ring-[#ece5db]" aria-hidden="true" />}
          </button>
          {tab !== 'publish' && <button type="button" onClick={() => open('publish')} aria-label="Nouveau bien" className="lx-btn !min-h-10"><Plus className="w-4 h-4" aria-hidden="true" /><span className="hidden sm:inline">Nouveau bien</span></button>}
        </>
      )}
      footer={(
        <div className="flex items-center gap-3 pt-3 border-t border-white/10">
          <span className="lx-tan w-9 h-9 shrink-0 rounded-full grid place-items-center font-semibold" aria-hidden="true">{admin.name?.[0]?.toUpperCase() || 'A'}</span>
          <span className="flex-1 min-w-0 text-sm text-white"><strong className="block truncate font-semibold">{admin.name}</strong><span className="block text-xs text-[#c4b6a7]">Administrateur</span></span>
          <button type="button" onClick={onLogout} title="Déconnexion" aria-label="Déconnexion" className="p-2.5 -me-2 rounded-lg text-[#d9cdc0] hover:text-white hover:bg-black/30 cursor-pointer"><LogOut className="w-4.5 h-4.5" aria-hidden="true" /></button>
        </div>
      )}
    >
      {tab === 'home' && <AdminHome token={token} stats={stats} onOpen={open} />}
      {tab === 'publish' && <PublishTab token={token} />}
      {tab === 'listings' && <ListingsTab token={token} />}
      {tab === 'requests' && <RequestsTab token={token} />}
      {tab === 'bookings' && <BookingsTab token={token} />}
      {tab === 'owners' && <OwnersTab token={token} />}
      {tab === 'offers' && <OffersTab token={token} />}
      {tab === 'contacts' && <ContactsTab token={token} />}
      {tab === 'users' && <UsersTab token={token} />}
    </LeatherShell>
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
