import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import Field from '../components/Field.jsx';
import { useAuth } from '../context/auth.js';

export default function LoginPage() {
  const { user, loading, notice, login } = useAuth();
  const [values, setValues] = useState({ username: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="page-message">Loading…</p>;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/events' : '/'} replace />;

  const bind = (name) => ({
    value: values[name],
    onChange: (event) => setValues((old) => ({ ...old, [name]: event.target.value })),
  });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // The page changes by itself once the user is set.
      await login(values);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  const hasFieldErrors = Object.keys(error?.fields ?? {}).length > 0;

  return (
    <div className="login">
      <div className="login-card">
        <img src="/icon.svg" alt="" width="44" height="44" />
        <h1>Log in to Event Portal</h1>
        {notice && !error && (
          <p className="alert warning" role="alert">
            {notice}
          </p>
        )}
        {error && !hasFieldErrors && (
          <p className="alert error" role="alert">
            {error.message}
          </p>
        )}
        <form onSubmit={submit} noValidate>
          <Field label="Username" error={error?.fields.username}>
            {(props) => (
              <input
                {...props}
                {...bind('username')}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
              />
            )}
          </Field>
          <Field label="Password" error={error?.fields.password}>
            {(props) => (
              <input
                {...props}
                {...bind('password')}
                type="password"
                autoComplete="current-password"
              />
            )}
          </Field>
          <button type="submit" className="button full" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <Link to="/">See public events</Link>
      </div>
    </div>
  );
}
