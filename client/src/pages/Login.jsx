import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertCircle } from 'lucide-react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import { GuestOnly } from '../components/RouteGuards.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import PasswordInput from '../components/ui/PasswordInput.jsx';
import { homeFor, useAuth } from '../context/AuthContext.jsx';
import { applyServerFieldErrors } from '../lib/formErrors.js';
import { loginFormSchema } from '../lib/schemas.js';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@demo.com', password: 'Admin@123' },
  { label: 'Host · Ms. Sharma', email: 'host1@demo.com', password: 'Host@123' },
  { label: 'Host · Mr. Rao', email: 'host2@demo.com', password: 'Host@123' },
];

function LoginScreen() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(location.state?.from || homeFor(user), { replace: true });
    } catch (error) {
      setServerError(error.message);
      if (!applyServerFieldErrors(error, setError)) {
        toast.error(error.message);
      }
    }
  };

  const fillDemo = (account) => {
    setValue('email', account.email, { shouldValidate: true });
    setValue('password', account.password, { shouldValidate: true });
    toast.info('Demo credentials filled — press Sign in.');
  };

  return (
    <AuthLayout
      eyebrow="Host access"
      title="Run the room."
      subtitle="Sign in to build quizzes, launch live games and read the reports afterwards. Players never need an account."
      footer={
        <>
          New to QuizBlitz?{' '}
          <Link to="/register" className="font-semibold text-brand hover:underline">
            Create a host account
          </Link>
        </>
      }
    >
      <Card className="p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Host sign in</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-muted">
          Use your host account. Players only need a PIN.
        </p>

        {serverError ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-answer-red/25 bg-answer-red/5 px-3.5 py-3 text-sm text-answer-red"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            label="Email"
            type="email"
            placeholder="you@school.edu"
            autoComplete="email"
            required
            error={errors.email?.message}
            {...register('email')}
          />
          <PasswordInput
            label="Password"
            placeholder="••••••••"
            autoComplete="current-password"
            required
            error={errors.password?.message}
            {...register('password')}
          />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Sign in
          </Button>
        </form>

        <div className="mt-6 rounded-xl border border-line bg-brand-soft/45 p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
            Demo accounts
          </p>
          <div className="mt-2 grid gap-1">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => fillDemo(account)}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-white"
              >
                <span className="font-semibold text-ink">{account.label}</span>
                <span className="truncate font-mono text-[11px] text-muted">{account.email}</span>
              </button>
            ))}
          </div>
        </div>
      </Card>
    </AuthLayout>
  );
}

export default function Login() {
  return (
    <GuestOnly>
      <LoginScreen />
    </GuestOnly>
  );
}
