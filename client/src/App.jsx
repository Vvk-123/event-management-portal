import { Navigate, Outlet, Route, Routes } from 'react-router';
import Layout from './components/Layout.jsx';
import { useAuth } from './context/auth.js';
import AdminEventsPage from './pages/AdminEventsPage.jsx';
import CategoriesPage from './pages/CategoriesPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import PublicEventsPage from './pages/PublicEventsPage.jsx';

/** Hides admin pages from others. The API checks the role again on every request. */
function AdminOnly() {
  const { user, loading } = useAuth();
  if (loading) return <p className="page-message">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'admin' ? <Outlet /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Layout />}>
        <Route index element={<PublicEventsPage />} />
        <Route element={<AdminOnly />}>
          <Route path="admin/events" element={<AdminEventsPage />} />
          <Route path="admin/categories" element={<CategoriesPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
