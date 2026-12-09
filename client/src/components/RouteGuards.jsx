import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import FullPageLoader from './ui/FullPageLoader.jsx';

/**
 * Guards nested routes. Optionally requires a role (e.g. ADMIN).
 */
export function RequireAuth({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader label="Restoring your session…" />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/host/quizzes'} replace />;
  }
  return <Outlet />;
}

/** Inverted guard for login/register: signed-in users skip the form. */
export function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader label="Loading…" />;
  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/host/quizzes'} replace />;
  }
  return children;
}
