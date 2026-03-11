import { HashRouter, Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KuenstlerPage from '@/pages/KuenstlerPage';
import KunstwerkePage from '@/pages/KunstwerkePage';
import AusstellungenPage from '@/pages/AusstellungenPage';
import AusstellungsstueckePage from '@/pages/AusstellungsstueckePage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardOverview />} />
          <Route path="kuenstler" element={<KuenstlerPage />} />
          <Route path="kunstwerke" element={<KunstwerkePage />} />
          <Route path="ausstellungen" element={<AusstellungenPage />} />
          <Route path="ausstellungsstuecke" element={<AusstellungsstueckePage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}