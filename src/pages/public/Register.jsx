import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { passwordProblems, roleHomePath } from '../../lib/domain';
import { validateInput } from '../../services/coreEngine';
import { ErrorBanner, Field, Logo } from '../../components/ui';

/**
 * Public registration for Patient and Doctor accounts only.
 * Administrator accounts are never created from this page.
 */
export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('PATIENT');

  // Doctor-only fields
  const [specialization, setSpecialization] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [consultationFee, setConsultationFee] = useState('');

  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const livePasswordProblems = password ? passwordProblems(password) : [];

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);
    setInfoMessage(null);

    const nextErrors = {};
    if (!fullName.trim()) nextErrors.fullName = 'Please enter your full name.';
    // Email/password/phone rules run in the Rust core engine
    // (WebAssembly, with an identical JavaScript fallback).
    const checks = await validateInput({ email, password, phone });
    if (!email.trim()) nextErrors.email = 'Please enter your email address.';
    else if (!checks.emailValid) nextErrors.email = 'Please enter a valid email address.';

    if (!password) nextErrors.password = 'Please create a password.';
    else if (checks.passwordProblems.length > 0) {
      nextErrors.password = `Your password needs ${checks.passwordProblems.join(' and ')}.`;
    }

    if (!phone.trim()) nextErrors.phone = 'Please enter your phone number.';
    else if (!checks.phoneValid) nextErrors.phone = 'Please enter a valid phone number.';

    if (role === 'DOCTOR') {
      if (!specialization.trim())
        nextErrors.specialization = 'Please enter your specialization (e.g. Cardiology).';
      if (!qualification.trim())
        nextErrors.qualification = 'Please enter your qualification (e.g. MBBS, MD).';

      const experienceNumber = Number(experience);
      if (experience === '' || Number.isNaN(experienceNumber) || experienceNumber < 0)
        nextErrors.experience = 'Please enter your years of experience (0 or more).';

      const feeNumber = Number(consultationFee);
      if (consultationFee === '' || Number.isNaN(feeNumber) || feeNumber < 0)
        nextErrors.consultationFee = 'Please enter your consultation fee in rupees (0 or more).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        role,
        ...(role === 'DOCTOR'
          ? {
              doctor: {
                specialization: specialization.trim(),
                qualification: qualification.trim(),
                experience: Number(experience),
                consultationFee: Number(consultationFee),
              },
            }
          : {}),
      });

      if (result.profile) {
        toast.success(`Welcome to MediConnect, ${result.profile.fullName}.`);
        navigate(roleHomePath(result.profile.role), { replace: true });
      } else {
        // e.g. email confirmation is required before the first sign-in.
        setInfoMessage(
          result.message ||
            'Your account has been created. Please check your email, then sign in.',
        );
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[520px] px-4 py-10 sm:py-14">
      <div className="rounded-xl bg-portal-register-card p-7 shadow-[0_24px_55px_rgba(0,0,0,0.45)] sm:p-9">
        <div className="flex justify-center">
          <span className="rounded-xl bg-white px-3 py-1.5">
            <Logo className="h-[54px] w-[170px]" />
          </span>
        </div>
        <h1 className="mt-5 text-center text-[30px] font-bold text-white">
          Create <span className="glow-text text-portal-cyan">Account</span>
        </h1>
        <p className="mt-1 text-center text-sm text-portal-pale-2">
          Connecting Patients, Doctors &amp; Better Healthcare.
        </p>
        <p className="mt-4 rounded-lg border border-portal-cyan/30 bg-portal-input px-4 py-3 text-center text-sm text-portal-pale">
          Your account is stored — sign in later with the same email and password.
        </p>

        {formError && (
          <div className="mt-5">
            <ErrorBanner message={formError} />
          </div>
        )}

        {infoMessage && (
          <div
            className="mt-5 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
            role="status"
          >
            <p className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{infoMessage}</span>
            </p>
            <Link to="/login" className="mt-2 inline-block font-semibold text-portal-cyan hover:underline">
              Go to Login
            </Link>
          </div>
        )}

        <form className="dark-form mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Account Type</legend>
            <div className="grid grid-cols-2 gap-3">
              <label
                htmlFor="register-role-patient"
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition ${
                  role === 'PATIENT'
                    ? 'border-portal-cyan bg-portal-input text-white shadow-[0_0_16px_rgba(53,213,255,0.25)]'
                    : 'border-slate-600 bg-transparent text-portal-pale hover:border-portal-cyan/60'
                }`}
              >
                <input
                  id="register-role-patient"
                  name="role"
                  type="radio"
                  value="PATIENT"
                  checked={role === 'PATIENT'}
                  onChange={() => setRole('PATIENT')}
                  disabled={submitting}
                  className="h-4 w-4 accent-[#35d5ff]"
                />
                Patient
              </label>
              <label
                htmlFor="register-role-doctor"
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition ${
                  role === 'DOCTOR'
                    ? 'border-portal-cyan bg-portal-input text-white shadow-[0_0_16px_rgba(53,213,255,0.25)]'
                    : 'border-slate-600 bg-transparent text-portal-pale hover:border-portal-cyan/60'
                }`}
              >
                <input
                  id="register-role-doctor"
                  name="role"
                  type="radio"
                  value="DOCTOR"
                  checked={role === 'DOCTOR'}
                  onChange={() => setRole('DOCTOR')}
                  disabled={submitting}
                  className="h-4 w-4 accent-[#35d5ff]"
                />
                Doctor
              </label>
            </div>
          </fieldset>

          <Field label="Full Name" htmlFor="register-full-name" error={errors.fullName}>
            <input
              id="register-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              className="input"
              placeholder={role === 'DOCTOR' ? 'e.g. Dr. Ananya Rao' : 'e.g. Priya Sharma'}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={submitting}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email Address" htmlFor="register-email" error={errors.email}>
              <input
                id="register-email"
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
            <Field label="Phone Number" htmlFor="register-phone" error={errors.phone}>
              <input
                id="register-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                className="input"
                placeholder="e.g. +91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={submitting}
              />
            </Field>
          </div>

          <Field label="Password" htmlFor="register-password" error={errors.password}>
            <div className="relative">
              <input
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="input pr-11"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                aria-describedby="register-password-hint"
              />
              <button
                type="button"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-portal-pale-2 hover:text-portal-cyan"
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
            <p id="register-password-hint" className="mt-1 text-xs text-portal-pale-2">
              Use at least 8 characters with a letter and a number.
              {password && livePasswordProblems.length > 0 && (
                <span className="text-rose-300"> Still needs {livePasswordProblems.join(' and ')}.</span>
              )}
              {password && livePasswordProblems.length === 0 && (
                <span className="font-semibold text-emerald-300"> This password meets the requirements.</span>
              )}
            </p>
          </Field>

          {role === 'DOCTOR' && (
            <fieldset className="space-y-4 rounded-lg border border-slate-600/70 bg-portal-input/50 p-4">
              <legend className="px-1 text-sm font-bold">Doctor Details</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Specialization"
                  htmlFor="register-specialization"
                  error={errors.specialization}
                >
                  <input
                    id="register-specialization"
                    name="specialization"
                    type="text"
                    className="input"
                    placeholder="e.g. Cardiology"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    disabled={submitting}
                  />
                </Field>
                <Field label="Qualification" htmlFor="register-qualification" error={errors.qualification}>
                  <input
                    id="register-qualification"
                    name="qualification"
                    type="text"
                    className="input"
                    placeholder="e.g. MBBS, MD"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    disabled={submitting}
                  />
                </Field>
                <Field
                  label="Experience (years)"
                  htmlFor="register-experience"
                  error={errors.experience}
                >
                  <input
                    id="register-experience"
                    name="experience"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    className="input"
                    placeholder="e.g. 8"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    disabled={submitting}
                  />
                </Field>
                <Field
                  label="Consultation Fee (₹)"
                  htmlFor="register-consultation-fee"
                  error={errors.consultationFee}
                >
                  <input
                    id="register-consultation-fee"
                    name="consultationFee"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    className="input"
                    placeholder="e.g. 500"
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    disabled={submitting}
                  />
                </Field>
              </div>
              <p className="text-xs leading-relaxed text-portal-pale-2">
                These details appear in the doctor directory so patients can choose the right
                doctor. You can update them later from your doctor profile.
              </p>
            </fieldset>
          )}

          <button
            type="submit"
            className="btn-cyan-solid flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-55"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Creating your account…
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" aria-hidden />
                Create {role === 'DOCTOR' ? 'Doctor' : 'Patient'} Account
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-portal-pale">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-portal-cyan hover:underline">
            Login
          </Link>
        </p>
        <p className="mt-2 text-center text-sm">
          <Link to="/" className="font-semibold text-portal-cyan hover:underline">
            Back to Home
          </Link>
        </p>
      </div>
    </div>
  );
}
