const API_URL = import.meta.env.VITE_API_URL || '/api';

export async function api(path, options = {}) {
  const token = localStorage.getItem('atlassi-token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const cleanBase = API_URL.endsWith('/') ? API_URL.slice(0, -1) : API_URL;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${cleanBase}${cleanPath}`, {
    ...options,
    headers
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || 'Something went wrong.');
    error.code = payload.code;
    throw error;
  }
  return payload;
}

export const auth = {
  register: (data) => api('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => api('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  config: () => api('/auth/config'),
  google: (credential) => api('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  savePhone: (phone) => api('/auth/phone', { method: 'PATCH', body: JSON.stringify({ phone }) }),
  verifyEmail: (token) => api('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
  forgotPassword: (data) => api('/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (data) => api('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  me: () => api('/auth/me'),
  phoneCode: (phone, lang) => api('/auth/phone-code', { method: 'POST', body: JSON.stringify({ phone, lang }) }),
  checkPhoneCode: (phone, code) => api('/auth/phone-code/check', { method: 'POST', body: JSON.stringify({ phone, code }) }),
  logout: () => api('/auth/logout', { method: 'POST' })
};

// Without the sign-in header, so one saved answer can serve everyone
export const weatherApi = {
  now: () => fetch(`${API_URL.replace(/\/$/, '')}/weather`).then((res) => (res.ok ? res.json() : { data: null }))
};

export const listingsApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.append(key, value);
      }
    });
    const queryString = query.toString();
    return api(`/listings${queryString ? `?${queryString}` : ''}`);
  },
  getById: (id) => api(`/listings/${id}`),
  create: (data) => api('/listings', { method: 'POST', body: JSON.stringify(data) }),
  getMyListings: () => api('/me/listings'),
  updateStatus: (id, status) => api(`/listings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
};

export const offersApi = {
  create: (listingId, data) => api(`/listings/${listingId}/offers`, { method: 'POST', body: JSON.stringify(data) }),
  getMyOffers: () => api('/me/offers'),
  getReceivedOffers: () => api('/me/received-offers'),
  updateStatus: (id, status, ownerResponse) => api(`/offers/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, ownerResponse }) })
};

export const favoritesApi = {
  toggle: (listingId) => api(`/favorites/${listingId}`, { method: 'POST' }),
  getAll: () => api('/me/favorites')
};

export const requestsApi = {
  create: (data) => api('/requests', { method: 'POST', body: JSON.stringify(data) }),
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api(`/requests${query ? `?${query}` : ''}`);
  }
};

export const bookingsApi = {
  busy: (checkIn, checkOut) => api(`/stays/busy?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`),
  booked: (listingId, unitId) => api(`/listings/${listingId}/booked${unitId ? `?unitId=${unitId}` : ''}`),
  units: (listingId, checkIn, checkOut) =>
    api(`/listings/${listingId}/units${checkIn && checkOut ? `?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}` : ''}`),
  create: (listingId, data) => api(`/listings/${listingId}/bookings`, { method: 'POST', body: JSON.stringify(data) }),
  getReceived: () => api('/me/received-bookings'),
  updateStatus: (id, status, ownerNote) =>
    api(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, ownerNote }) })
};

const query = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return q.toString() ? `?${q}` : '';
};

/** Where a place is edited: by the team, or by its owner (who cannot touch the prices) */
export const editPath = (id, owner) => `${owner ? '/me/owner' : '/admin'}/listings/${id}`;

// The owner's space: only the stays whose owner is the signed-in person
export const ownerApi = {
  overview: (scope) => api(`/me/owner/overview${query(scope)}`),
  revenue: (scope) => api(`/me/owner/revenue${query({ ...scope, months: 12 })}`),
  units: () => api('/me/owner/units'),
  place: (id) => api(`/me/owner/listings/${id}`),
  reviews: (scope) => api(`/me/owner/reviews${query(scope)}`),
  reply: (reviewId, reply) => api(`/reviews/${reviewId}/reply`, { method: 'POST', body: JSON.stringify({ reply }) }),
  dismissInspection: (bookingId) => api(`/bookings/${bookingId}/inspection-dismiss`, { method: 'PATCH' })
};

/** The calendar of every apartment: `owner` for their own stays, otherwise the team with its admin token */
export const boardApi = (owner, token) => {
  const call = (path, method = 'GET', body) => api(path, { method, ...(body && { body: JSON.stringify(body) }), ...(token && { headers: { Authorization: `Bearer ${token}` } }) });
  const at = (listingId, path) => `${editPath(listingId, owner)}${path}`;
  return {
    load: () => call(owner ? '/me/owner/board' : '/admin/board'),
    nights: (listingId, change) => call(at(listingId, '/nights'), 'POST', change),
    calendars: (listingId, unitId) => call(at(listingId, `/calendars${query({ unitId })}`)),
    addCalendar: (listingId, data) => call(at(listingId, '/calendars'), 'POST', data),
    syncCalendar: (listingId, id) => call(at(listingId, `/calendars/${id}/sync`), 'POST'),
    removeCalendar: (listingId, id) => call(at(listingId, `/calendars/${id}`), 'DELETE'),
    status: (bookingId, status) => call(`${owner ? '' : '/admin'}/bookings/${bookingId}/status`, 'PATCH', { status })
  };
};

// The guest's own stays and reviews
export const reviewsApi = {
  forListing: (listingId) => api(`/listings/${listingId}/reviews`),
  myStays: () => api('/me/bookings'),
  create: (bookingId, data) => api(`/bookings/${bookingId}/review`, { method: 'POST', body: JSON.stringify(data) }),
  write: (listingId, data) => api(`/listings/${listingId}/reviews`, { method: 'POST', body: JSON.stringify(data) })
};

export const inquiriesApi = {
  send: (listingId, message) => api(`/listings/${listingId}/inquire`, { method: 'POST', body: JSON.stringify({ message }) })
};
