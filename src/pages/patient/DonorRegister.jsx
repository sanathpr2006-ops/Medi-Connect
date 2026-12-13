import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { BLOOD_GROUPS } from '../../lib/types';
import {
  ConfirmDialog,
  ErrorBanner,
  Field,
  Loading,
  PageTitle,
  StatusBadge,
} from '../../components/ui';

export default function DonorRegister() {
  const { profile } = useAuth();
  const toast = useToast();
  const patientId = profile?.id ?? '';

  const { data: existing, loading, error, reload } = useAsync(
    () => dataService.getOwnDonor(patientId),
    [patientId],
  );

  const [donorName, setDonorName] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [contactConsent, setContactConsent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  // Prefill from the saved registration, or from the profile for a new one.
  useEffect(() => {
    if (loading || !profile) return;
    if (existing) {
      setDonorName(existing.donorName);
      setBloodGroup(existing.bloodGroup);
      setPhone(existing.phone ?? '');
      setCity(existing.city);
      setIsAvailable(existing.isAvailable);
      setContactConsent(existing.contactConsent);
    } else {
      setDonorName(profile.fullName);
      setPhone(profile.phone ?? '');
    }
  }, [existing, loading, profile]);

  if (!profile) return <Loading label="Loading donor registration…" />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!profile) return;
    const errors = {};
    if (!donorName.trim()) errors.donorName = 'Please enter the donor name.';
    if (!phone.trim()) errors.phone = 'Please enter a phone number.';
    if (!city.trim()) errors.city = 'Please enter your city.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setSubmitError(null);
    try {
      await dataService.saveDonor(
        profile.id,
        {
          donorName: donorName.trim(),
          bloodGroup,
          phone: phone.trim(),
          city: city.trim(),
          isAvailable,
          contactConsent,
        },
        existing?.donorId,
      );
      toast.success(existing ? 'Donor registration updated.' : 'You are now registered as a blood donor.');
      reload();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!existing) return;
    setRemoving(true);
    try {
      await dataService.deleteDonor(existing.donorId);
      toast.success('Donor registration removed.');
      setConfirmRemove(false);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div>
      <PageTitle
        title="Register as a Blood Donor"
        subtitle="Help patients in need by joining the donor directory."
        actions={
          <Link to="/patient/donors" className="btn-outline inline-flex items-center gap-2">
            <Droplets className="h-4 w-4" aria-hidden /> View donor directory
          </Link>
        }
      />

      {error && (
        <>
          <ErrorBanner message={error} />
          <button type="button" className="btn-outline mb-4" onClick={reload}>
            Try again
          </button>
        </>
      )}
      {submitError && <ErrorBanner message={submitError} />}

      {loading ? (
        <Loading label="Loading your donor registration…" />
      ) : (
        <>
          {existing && (
            <section className="card mb-5 max-w-2xl p-5" aria-labelledby="current-registration-heading">
              <h2 id="current-registration-heading" className="text-lg font-bold text-heading">
                Your current registration
              </h2>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-heading-2">Donor name</dt>
                  <dd className="text-body">{existing.donorName}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Blood group</dt>
                  <dd>
                    <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-900">
                      {existing.bloodGroup}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">City</dt>
                  <dd className="text-body">{existing.city}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Availability</dt>
                  <dd>
                    <StatusBadge status={existing.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Phone in directory</dt>
                  <dd className="text-body">
                    {existing.contactConsent ? 'Shown with your consent' : 'Hidden — no consent given'}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                className="mt-4 inline-flex items-center gap-2 rounded-[0.625rem] border border-red-300 px-4 py-2 font-semibold text-red-700 hover:bg-red-50"
                onClick={() => setConfirmRemove(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Remove registration
              </button>
            </section>
          )}

          <form onSubmit={handleSubmit} className="card max-w-2xl space-y-5 p-6" noValidate>
            <h2 className="text-lg font-bold text-heading">
              {existing ? 'Edit your registration' : 'Donor registration form'}
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Donor name" htmlFor="donor-name" error={fieldErrors.donorName}>
                <input
                  id="donor-name"
                  type="text"
                  className="input"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Blood group" htmlFor="donor-blood-group">
                <select
                  id="donor-blood-group"
                  className="input"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  required
                >
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Phone number" htmlFor="donor-phone" error={fieldErrors.phone}>
                <input
                  id="donor-phone"
                  type="tel"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </Field>
              <Field label="City" htmlFor="donor-city" error={fieldErrors.city}>
                <input
                  id="donor-city"
                  type="text"
                  className="input"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </Field>
            </div>

            <div className="space-y-3">
              <label htmlFor="donor-available" className="flex items-start gap-2 text-sm text-body">
                <input
                  id="donor-available"
                  type="checkbox"
                  className="mt-0.5 h-4 w-4"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                />
                <span>
                  <span className="font-semibold text-heading-2">Available to donate</span>
                  <span className="block text-body/75">
                    Turn this off when you are temporarily unable to donate.
                  </span>
                </span>
              </label>
              <label htmlFor="donor-consent" className="flex items-start gap-2 text-sm text-body">
                <input
                  id="donor-consent"
                  type="checkbox"
                  className="mt-0.5 h-4 w-4"
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                />
                <span>
                  <span className="font-semibold text-heading-2">Share my phone number</span>
                  <span className="block text-body/75">
                    Your phone number is shown in the directory only if you consent.
                  </span>
                </span>
              </label>
            </div>

            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : existing ? 'Save changes' : 'Register as donor'}
            </button>
          </form>
        </>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title="Remove donor registration?"
        message="You will be removed from the blood donor directory. You can register again at any time."
        confirmLabel="Remove registration"
        danger
        busy={removing}
        onConfirm={handleRemove}
        onCancel={() => setConfirmRemove(false)}
      />
    </div>
  );
}
