import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { LanguageProvider } from './lib/i18n.jsx';
import AdminPage from './components/AdminPage.jsx';
import { OwnerDashboard, OWNER_PATH } from './components/owner/OwnerDashboard.jsx';

const path = window.location.pathname.toLowerCase();
const isAdmin = path.startsWith('/admin');
const isOwner = path.startsWith(OWNER_PATH);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      {isAdmin ? <AdminPage /> : isOwner ? <OwnerDashboard /> : <App />}
    </LanguageProvider>
  </StrictMode>,
);

