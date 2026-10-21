import { Navigate, Route, Routes } from 'react-router';
import { SiteLayout } from './layouts/SiteLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { Home } from './pages/home/Home';
import { Studio } from './pages/studio/Studio';
import { QuoteView } from './pages/quote/QuoteView';
import { Collection } from './pages/shop/Collection';
import { FabricDetail } from './pages/shop/FabricDetail';
import { BookVisitPage } from './pages/shop/BookVisit';
import { ComingSoon } from './pages/ComingSoon';
import { Login } from './pages/admin/Login';
import { Leads } from './pages/admin/leads/Leads';
import { Quotes } from './pages/admin/quotes/Quotes';
import { Visits } from './pages/admin/visits/Visits';
import { Orders } from './pages/admin/orders/Orders';
import { Fabrics } from './pages/admin/fabrics/Fabrics';
import { RequireAuth } from './lib/auth';

export function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="studio" element={<Studio />} />
        <Route path="curtains" element={<Collection />} />
        <Route path="fabrics" element={<Collection />} />
        <Route path="fabrics/:slug" element={<FabricDetail />} />
        <Route path="quote/:token" element={<QuoteView />} />
        <Route path="visit" element={<BookVisitPage />} />
        <Route path="*" element={<ComingSoon title="Page not found" />} />
      </Route>
      <Route path="admin/login" element={<Login />} />
      <Route path="admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
        <Route index element={<Navigate to="leads" replace />} />
        <Route path="leads" element={<Leads />} />
        <Route path="leads/:id" element={<Leads />} />
        <Route path="quotes" element={<Quotes />} />
        <Route path="quotes/:id" element={<Quotes />} />
        <Route path="visits" element={<Visits />} />
        <Route path="orders" element={<Orders />} />
        <Route path="fabrics" element={<Fabrics />} />
      </Route>
    </Routes>
  );
}
