import { useEffect, useState } from 'react';
import { Save, Stethoscope } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { formatMoney } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import {
  EmptyState,
  ErrorBanner,
  Field,
  Loading,
  PageTitle,
  StatusBadge,
} from '../../components/ui';

export default function DoctorProfile() {
  const { profile, setProfile } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [consultationFee, setConsultationFee] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const doctorState = useAsync(
    () => (profile ? dataService.getDoctorByUserId(profile.id) : Promise.resolve(null)),
    [profile?.id],
  );
  const doctor = doctorState.data;

  // Seed the form once the linked doctor record loads.
  useEffect(() => {
    if (!doctor) return;
    setFullName(doctor.fullName);
    setPhone(doctor.phone);
    setSpecialization(doctor.specialization);
    setQualification(doctor.qualification);
    setExperience(String(doctor.experience));
    setConsultationFee(String(doctor.consultationFee));
    setIsAvailable(doctor.isAvailable);
    // Only re-seed when a different doctor record loads, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor?.doctorId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!doctor) return;
    const experienceYears = Number(experience);
    const fee = Number(consultationFee);
    if (!fullName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!specialization.trim()) {
      setFormError('Please enter your specialization.');
      return;
    }
    if (experience.trim() === '' || Number.isNaN(experienceYears) || experienceYears < 0) {
      setFormError('Experience must be a number of years, 0 or more.');
      return;
    }
    if (consultationFee.trim() === '' || Number.isNaN(fee) || fee < 0) {
      setFormError('Consultation fee must be an amount of ₹0 or more.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      await dataService.updateDoctorProfile(doctor.doctorId, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        specialization: specialization.trim(),
        qualification: qualification.trim(),
        experience: experienceYears,
        consultationFee: fee,
        isAvailable,
      });
      // Keep the signed-in account's name and phone in sync with the directory.
      const updatedProfile = await dataService.updateOwnProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      setProfile(updatedProfile);
      toast.success('Your doctor profile has been updated.');
      doctorState.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const previewFee = Number(consultationFee);
  const previewExperience = Number(experience);

  return (
    <div>
      <PageTitle
        title="My Profile"
        subtitle="Keep your directory listing accurate — this is what patients see when they book."
      />

      {doctorState.loading ? (
        <Loading label="Loading your profile…" />
      ) : doctorState.error ? (
        <ErrorBanner message={doctorState.error} />
      ) : !doctor ? (
        <>
          <EmptyState
            title="Your doctor profile is not linked yet"
            message={`You are signed in as ${profile?.fullName ?? 'a doctor'} (${profile?.email ?? 'no email on file'}), but this account is not linked to a doctor record in the MediConnect directory, so there is no public profile to edit and patients cannot book with you yet. Ask an administrator to create your doctor record or link the existing one to this email address. Once it is linked, you can edit your specialization, fee and availability here.`}
          />
          {profile && (
            <div className="card mt-4 p-5 text-sm">
              <p className="mb-2 font-bold text-heading">Your account details</p>
              <p>
                <span className="font-semibold text-heading-2">Name: </span>
                {profile.fullName}
              </p>
              <p>
                <span className="font-semibold text-heading-2">Email: </span>
                {profile.email}
              </p>
              <p>
                <span className="font-semibold text-heading-2">Phone: </span>
                {profile.phone || '—'}
              </p>
              <p className="mt-2 text-body/75">
                Share the email above with the administrator so your doctor record can be linked
                to the right account.
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          {!doctor.isActive && (
            <div
              className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              role="alert"
            >
              Your directory listing is currently inactive, so patients cannot book new
              appointments with you. You can still edit your details below — contact an
              administrator to reactivate your listing.
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
            <form className="card p-5" onSubmit={handleSubmit} noValidate>
              {formError && <ErrorBanner message={formError} />}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="profile-name">
                  <input
                    id="profile-name"
                    className="input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </Field>
                <Field label="Email (cannot be changed here)" htmlFor="profile-email">
                  <input
                    id="profile-email"
                    className="input bg-table-head/60"
                    value={doctor.email}
                    readOnly
                    disabled
                    autoComplete="email"
                  />
                </Field>
                <Field label="Phone" htmlFor="profile-phone">
                  <input
                    id="profile-phone"
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoComplete="tel"
                    inputMode="tel"
                  />
                </Field>
                <Field label="Specialization" htmlFor="profile-specialization">
                  <input
                    id="profile-specialization"
                    className="input"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Cardiology"
                    required
                  />
                </Field>
                <Field label="Qualification" htmlFor="profile-qualification">
                  <input
                    id="profile-qualification"
                    className="input"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. MBBS, MD"
                  />
                </Field>
                <Field label="Experience (years)" htmlFor="profile-experience">
                  <input
                    id="profile-experience"
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    inputMode="numeric"
                  />
                </Field>
                <Field label="Consultation fee (₹)" htmlFor="profile-fee">
                  <input
                    id="profile-fee"
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    inputMode="numeric"
                  />
                </Field>
                <div className="flex items-end pb-1">
                  <label
                    htmlFor="profile-available"
                    className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-heading-2"
                  >
                    <input
                      id="profile-available"
                      type="checkbox"
                      className="h-5 w-5 accent-primary"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                    />
                    Available for new appointments
                  </label>
                </div>
              </div>
              <p className="mt-3 text-xs text-body/65">
                Turning availability off hides you from new bookings without cancelling existing
                appointments. Your name and phone are also updated on your sign-in account.
              </p>
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="btn-primary flex items-center gap-1.5"
                  disabled={saving}
                >
                  <Save className="h-4 w-4" aria-hidden />
                  {saving ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>

            <section className="card p-5" aria-labelledby="profile-preview-heading">
              <h2 id="profile-preview-heading" className="mb-4 text-sm font-bold tracking-wide text-muted uppercase">
                How patients see you
              </h2>
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-table-head text-primary">
                  <Stethoscope className="h-6 w-6" aria-hidden />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-heading">
                    {fullName.trim() || doctor.fullName}
                  </p>
                  <p className="text-sm font-medium text-primary">
                    {specialization.trim() || 'Specialization not set'}
                  </p>
                  {qualification.trim() && (
                    <p className="text-sm text-body/80">{qualification.trim()}</p>
                  )}
                </div>
              </div>
              <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-body/75">Experience</dt>
                  <dd className="font-semibold text-heading-2">
                    {Number.isNaN(previewExperience) || experience.trim() === ''
                      ? '—'
                      : `${previewExperience} ${previewExperience === 1 ? 'year' : 'years'}`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-body/75">Consultation fee</dt>
                  <dd className="font-semibold text-heading-2">
                    {Number.isNaN(previewFee) || consultationFee.trim() === ''
                      ? '—'
                      : formatMoney(previewFee)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-body/75">Availability</dt>
                  <dd>
                    <StatusBadge status={isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-body/65">
                This preview updates as you type. Changes go live for patients after you save.
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
