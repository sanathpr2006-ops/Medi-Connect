import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Info, Loader2, Mail } from 'lucide-react';
import { errorMessage, useToast } from '../../context/ToastContext';
import { isValidEmail } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { ErrorBanner, Field, Logo } from '../../components/ui';

/**
 * Requests a password reset for the given email and shows the
 * data service's reply exactly as returned (in demo mode it
 * explains that password reset needs the connected backend).
 */
export default function ForgotPassword() {
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [resultMessage, setResultMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);
    setResultMessage(null);

    if (!email.trim()) {
      setEmailError('Please enter the email address you registered with.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError(null);

    setSubmitting(true);
    try {
      const message = await dataService.requestPasswordReset(email.trim());
      setResultMessage(message);
      toast.success('Password reset request submitted.');
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[440px] px-4 py-10 sm:py-14">
      <div className="rounded-xl bg-portal-register-card p-7 shadow-[0_24px_55px_rgba(0,0,0,0.45)] sm:p-9">
        <div className="flex justify-center">
          <span className="rounded-xl bg-white px-3 py-1.5">
            <Logo className="h-[54px] w-[170px]" />
          </span>
        </div>
        <h1 className="mt-5 text-center text-[30px] font-bold text-white">
          Forgot <span className="glow-text text-portal-cyan">Password</span>
        </h1>
        <p className="mt-1 text-center text-sm text-portal-pale-2">
          Connecting Patients, Doctors &amp; Better Healthcare.
        </p>
        <p className="mt-3 text-center text-sm leading-relaxed text-portal-pale">
          Enter the email address you registered with and we will start the password reset process
          for your account.
        </p>

        {formError && (
          <div className="mt-5">
            <ErrorBanner message={formError} />
          </div>
        )}

        {resultMessage && (
          <div
            className="mt-5 rounded-lg border border-portal-cyan/30 bg-portal-input px-4 py-3 text-sm leading-relaxed text-portal-pale"
            role="status"
          >
            <p className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-portal-cyan" aria-hidden />
              <span>{resultMessage}</span>
            </p>
          </div>
        )}

        <form className="dark-form mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <Field label="Email Address" htmlFor="forgot-email" error={emailError || undefined}>
            <input
              id="forgot-email"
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

          <button
            type="submit"
            className="btn-cyan-solid flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-55"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Sending request…
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" aria-hidden />
                Request Password Reset
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-portal-pale">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-portal-cyan hover:underline">
            Back to Login
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-portal-pale">
          New to MediConnect?{' '}
          <Link to="/register" className="font-semibold text-portal-cyan hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-6 border-t border-slate-600/60 pt-4 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-portal-cyan hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
