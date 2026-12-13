import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { dataService, isDemoMode } from '../../lib/service';
import { formatDate } from '../../lib/domain';
import { ErrorBanner, Field, Loading, PageTitle, StatusBadge } from '../../components/ui';

export default function PatientProfile() {
  const { profile, setProfile } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone ?? '');
    }
  }, [profile]);

  if (!profile) return <Loading label="Loading your profile…" />;

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = {};
    if (!fullName.trim()) errors.fullName = 'Please enter your full name.';
    if (!phone.trim()) errors.phone = 'Please enter your phone number.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setSubmitError(null);
    try {
      const updated = await dataService.updateOwnProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      setProfile(updated);
      toast.success('Profile updated.');
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageTitle title="My Profile" subtitle="View and update your personal details." />

      {submitError && <ErrorBanner message={submitError} />}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <form onSubmit={handleSubmit} className="card space-y-5 p-6 lg:col-span-2" noValidate>
          <h2 className="text-lg font-bold text-heading">Personal details</h2>
          <Field label="Full name" htmlFor="profile-name" error={fieldErrors.fullName}>
            <input
              id="profile-name"
              type="text"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
          </Field>
          <Field label="Email" htmlFor="profile-email">
            <input
              id="profile-email"
              type="email"
              className="input opacity-70"
              value={profile.email}
              readOnly
              aria-readonly="true"
            />
          </Field>
          <Field label="Phone number" htmlFor="profile-phone" error={fieldErrors.phone}>
            <input
              id="profile-phone"
              type="tel"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
              required
            />
          </Field>
          <Field label="Role" htmlFor="profile-role">
            <input
              id="profile-role"
              type="text"
              className="input opacity-70"
              value="Patient"
              readOnly
              aria-readonly="true"
            />
          </Field>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <p className="text-sm text-body/75">
            {isDemoMode
              ? 'Email and password changes are not available in demo mode; they require the connected Supabase account.'
              : 'Email and password changes are handled through your Supabase account security settings, not here.'}
          </p>
        </form>

        <section className="card p-6" aria-labelledby="account-info-heading">
          <h2 id="account-info-heading" className="mb-4 text-lg font-bold text-heading">
            Account information
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-semibold text-heading-2">Member since</dt>
              <dd className="text-body">{formatDate(profile.createdAt.slice(0, 10))}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Account status</dt>
              <dd>
                <StatusBadge status={profile.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Role</dt>
              <dd className="text-body">Patient</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Email</dt>
              <dd className="break-all text-body">{profile.email}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
