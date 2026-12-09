import { Link } from 'react-router-dom';
import { Home, LogIn } from 'lucide-react';
import Logo from '../components/ui/Logo.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function NotFound() {
  const { user } = useAuth();
  const home = user ? (user.role === 'ADMIN' ? '/admin' : '/host/quizzes') : '/';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-5 text-center">
      <div className="surface-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative">
        <Logo />
        <p className="mt-10 font-display text-7xl font-extrabold tracking-tight text-brand">404</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-ink">
          This question doesn't exist.
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
          The page may have moved, or the link may be incomplete. Head back to the lobby.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button as={Link} to={home}>
            <Home className="h-4 w-4" /> Back home
          </Button>
          {user ? null : (
            <Button variant="secondary" as={Link} to="/login">
              <LogIn className="h-4 w-4" /> Host login
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
