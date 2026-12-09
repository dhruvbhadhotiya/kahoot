import { useAuth } from '../../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';
import Logo from './Logo.jsx';

export default function FullPageLoader({ label = 'Loading…' }) {
  const { user } = useAuth();
  const home = user?.role === 'ADMIN' ? '/admin' : user ? '/host/quizzes' : '/';

  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-6">
      <div className="flex flex-col items-center gap-5">
        <Logo to={home} />
        <Spinner size={28} />
        <p className="text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}
