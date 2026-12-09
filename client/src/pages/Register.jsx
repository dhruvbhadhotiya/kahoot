import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { registerFormSchema } from '../lib/schemas.js';

function RegisterScreen() {
  const { register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async ({ confirmPassword: _confirmPassword, ...values }) => {
    setServerError('');
    try {
      const user = await createAccount(values);
      toast.success(`Account created — welcome, ${user.name.split(' ')[0]}!`);
      navigate(homeFor(user), { replace: true });
    } catch (error) {
      setServerError(error.message);
      if (!applyServerFieldErrors(error, setError)) {
        toast.error(error.message);
      }
    }
  };

  return (
    <AuthLayout
      eyebrow="New host"
      title="Make the room louder."
      subtitle="Create an account to build quizzes, generate drafts with AI, host live games and export reports."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <Card className="p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Host sign up</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
          Create your account
        </h1>
        <p className="mt-2 text-sm text-muted">
          Free for classrooms. No credit card, no installs.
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
            label="Full name"
            placeholder="Ananya Sharma"
            autoComplete="name"
            required
            error={errors.name?.message}
            {...register('name')}
          />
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
            placeholder="At least 8 characters"
            autoComplete="new-password"
            required
            error={errors.password?.message}
            hint="Use at least 8 characters with a letter and a number."
            {...register('password')}
          />
          <PasswordInput
            label="Confirm password"
            placeholder="Repeat your password"
            autoComplete="new-password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Create host account
          </Button>
        </form>

        <p className="mt-4 text-center text-xs leading-relaxed text-muted">
          By creating an account you agree to keep quizzes classroom-friendly. Player nicknames are
          filtered automatically.
        </p>
      </Card>
    </AuthLayout>
  );
}

export default function Register() {
  return (
    <GuestOnly>
      <RegisterScreen />
    </GuestOnly>
  );
}
