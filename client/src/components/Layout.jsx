import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../context/auth.js';

export default function Layout() {
  const { user, loading, notice, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <img src="/icon.svg" alt="" width="28" height="28" />
            Event Portal
          </Link>
          <nav aria-label="Main">
            <NavLink to="/" end>
              Public events
            </NavLink>
            {user?.role === 'admin' && (
              <>
                <NavLink to="/admin/events">Manage events</NavLink>
                <NavLink to="/admin/categories">Categories</NavLink>
              </>
            )}
          </nav>
          <div className="account">
            {user && (
              <>
                <span className="account-name">{user.name}</span>
                <button type="button" className="button quiet" onClick={handleLogout}>
                  Log out
                </button>
              </>
            )}
            {!user && !loading && (
              <Link to="/login" className="button">
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>
      <main>
        {/* Public pages stay open after a logout, so the reason is shown here too. */}
        {!user && notice && (
          <p className="alert warning page-alert" role="alert">
            {notice}
          </p>
        )}
        <Outlet />
      </main>
    </>
  );
}
