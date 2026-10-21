import { Navigate, Route, Routes } from 'react-router';
import { SiteLayout } from './layouts/SiteLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { Home } from './pages/home/Home';
import { Studio } from './pages/studio/Studio';
import { QuoteView } from './pages/quote/QuoteView';
import { ComingSoon } from './pages/ComingSoon';
import { Login } from './pages/admin/Login';
import { Leads } from './pages/admin/leads/Leads';
import { RequireAuth } from './lib/auth';

export function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="studio" element={<Studio />} />
        <Route path="curtains" element={<ComingSoon title="Curtains" />} />
        <Route path="fabrics" element={<ComingSoon title="Fabrics" />} />
        <Route path="fabrics/:slug" element={<ComingSoon title="Fabric detail" />} />
        <Route path="quote/:token" element={<QuoteView />} />
        <Route path="visit" element={<ComingSoon title="Free measurement visit" />} />
        <Route path="*" element={<ComingSoon title="Page not found" />} />
      </Route>
      <Route path="admin/login" element={<Login />} />
      <Route path="admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
        <Route index element={<Navigate to="leads" replace />} />
        <Route path="leads" element={<Leads />} />
        <Route path="leads/:id" element={<Leads />} />
        <Route path="quotes" element={<ComingSoon title="Quotes" />} />
        <Route path="visits" element={<ComingSoon title="Visits" />} />
        <Route path="orders" element={<ComingSoon title="Orders" />} />
        <Route path="fabrics" element={<ComingSoon title="Fabrics" />} />
      </Route>
    </Routes>
  );
}
