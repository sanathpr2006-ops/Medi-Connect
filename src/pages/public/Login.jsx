import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { isValidEmail, roleHomePath } from '../../lib/domain';
import { DEMO_ACCOUNTS, isDemoMode } from '../../lib/service';
import { ErrorBanner, Field, Loading, Logo } from '../../components/ui';

export default function Login() {
  const { profile, loading: authLoading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Front-page Doctor button lands here: /login?as=doctor
  const doctorMode = searchParams.get('as') === 'doctor';

  const [email, setEmail] = useState(() => (doctorMode && isDemoMode ? 'doctor@mediconnect.demo' : ''));
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Already signed in: go straight to the right dashboard.
  useEffect(() => {
    if (!authLoading && profile) {
      navigate(
        doctorMode && profile.role === 'DOCTOR' ? '/doctor/appointments' : roleHomePath(profile.role),
        { replace: true },
      );
    }
  }, [authLoading, profile, navigate, doctorMode]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'Please enter your email address.';
    else if (!isValidEmail(email)) nextErrors.email = 'Please enter a valid email address.';
    if (!password) nextErrors.password = 'Please enter your password.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const signedIn = await login(email.trim(), password);
      toast.success(`Welcome back, ${signedIn.fullName}.`);
      navigate(
        doctorMode && signedIn.role === 'DOCTOR' ? '/doctor/appointments' : roleHomePath(signedIn.role),
        { replace: true },
      );
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrors({});
    setFormError(null);
  }

  if (authLoading) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-12">
        <Loading label="Checking your session…" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[430px] px-4 py-10 sm:py-14">
      <div className="rounded-2xl bg-white p-8 shadow-[0_18px_45px_rgba(23,105,170,0.16)] sm:p-10">
        <div className="flex justify-center">
          <Logo className="h-[60px] w-[180px]" />
        </div>
        <h1 className="mt-5 text-center text-[28px] font-bold text-[#1769aa]">{doctorMode ? 'Doctor Login' : 'Welcome Back'}</h1>
        <p className="mt-1 text-center text-sm text-slate-500">
          Connecting Patients, Doctors &amp; Better Healthcare.
        </p>
        <p className="mt-2 text-center text-sm text-slate-500">
          {doctorMode
            ? 'Sign in to approve and manage patient appointments.'
            : 'Sign in with the email and password you registered with.'}
        </p>

        {formError && (
          <div className="mt-5">
            <ErrorBanner message={formError} />
          </div>
        )}

        <form className="light-form mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <Field label="Email Address" htmlFor="login-email" error={errors.email}>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
          </Field>

          <Field label="Password" htmlFor="login-password" error={errors.password}>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="input pr-11"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
              <button
                type="button"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-heading"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
                disabled={submitting}
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden />
                )}
              </button>
            </div>
          </Field>

          <div className="text-right">
            <Link to="/forgot-password" className="text-sm font-semibold text-[#1769aa] hover:underline">
              Forgot your password?
            </Link>
          </div>

          <button
            type="submit"
            className="btn-login flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-55"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Signing in…
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" aria-hidden />
                Login
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-[#1769aa] hover:underline">
            Register
          </Link>
        </p>
        <p className="mt-2 text-center text-sm">
          <Link to="/" className="font-semibold text-[#1769aa] hover:underline">
            Back to Home
          </Link>
        </p>

        {isDemoMode && (
          <section
            className="mt-6 rounded-xl border border-[#cce8fa] bg-[#eaf4fe] p-4"
            aria-labelledby="demo-logins-heading"
          >
            <h2 id="demo-logins-heading" className="text-sm font-bold text-[#1769aa]">
              Demo logins (demo mode only)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              This copy of MediConnect is running in demo mode with sample accounts. Choose one to
              fill the form, then press Login.
            </p>
            <ul className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <li
                  key={account.email}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2"
                >
                  <span className="min-w-0 text-xs text-slate-600">
                    <span className="block font-bold text-[#1769aa]">{account.role}</span>
                    <span className="block break-all">{account.email}</span>
                    <span className="block">Password: {account.password}</span>
                  </span>
                  <button
                    type="button"
                    className="btn-outline px-3 py-1.5 text-xs"
                    onClick={() => fillDemoAccount(account.email, account.password)}
                    disabled={submitting}
                    aria-label={`Fill the ${account.role} demo login`}
                  >
                    Use {account.role} login
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
