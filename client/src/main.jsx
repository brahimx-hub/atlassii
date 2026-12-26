import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { FamilyDoor } from './components/door/FamilyDoor.jsx';
import { LanguageProvider } from './lib/i18n.jsx';
import AdminPage from './components/AdminPage.jsx';
import { ADMIN_PATH } from '../../shared/adminPath.js';
import { OwnerDashboard, OWNER_PATH } from './components/owner/OwnerDashboard.jsx';
import { PrivacyPage, PRIVACY_PATH } from './components/PrivacyPage.jsx';

const path = window.location.pathname.toLowerCase();
const isAdmin = path === ADMIN_PATH || path === `${ADMIN_PATH}/`;
const isOwner = path.startsWith(OWNER_PATH);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider dashboard={isAdmin || isOwner}>
      {isAdmin ? <AdminPage /> : isOwner ? <OwnerDashboard /> : path.startsWith(PRIVACY_PATH) ? <PrivacyPage /> : <><App /><FamilyDoor /></>}
    </LanguageProvider>
  </StrictMode>,
);

