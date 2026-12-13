import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../context/ToastContext';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { formatDate, formatMoney, formatTime, isActiveAppointment, todayISO } from '../../lib/domain';
import { validateBooking } from '../../services/coreEngine';
import { ErrorBanner, Field, Loading, PageTitle, StatusBadge } from '../../components/ui';

export default function BookAppointment() {
  const { profile } = useAuth();
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  const {
    data: setup,
    loading: setupLoading,
    error: setupError,
    reload: reloadSetup,
  } = useAsync(async () => {
    const [doctors, settings] = await Promise.all([
      dataService.listDoctors({ activeOnly: true }),
      dataService.getSettings(),
    ]);
    return { doctors, settings };
  }, []);

  const doctors = setup?.doctors ?? [];
  const slotTimes = setup?.settings.slotTimes ?? [];
  const selectedDoctor = doctors.find((d) => d.doctorId === doctorId) ?? null;

  const { data: dayAppointments } = useAsync(async () => {
    if (!doctorId || !date) return [];
    return dataService.listAppointments({ doctorId, date });
  }, [doctorId, date]);

  const takenSlots = new Set(
    (dayAppointments ?? []).filter(isActiveAppointment).map((a) => a.time),
  );

  if (!profile) return <Loading label="Loading booking form…" />;

  function resetForm() {
    setDoctorId('');
    setDate(todayISO());
    setTime('');
    setReason('');
    setFieldErrors({});
    setSubmitError(null);
    setConfirmation(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!profile) return;
    const errors = {};
    if (!doctorId) errors.doctorId = 'Please select a doctor.';
    if (!date) errors.date = 'Please select an appointment date.';
    else if (date < todayISO()) errors.date = 'Appointment date cannot be in the past.';
    if (!time) errors.time = 'Please select a time slot.';
    else if (takenSlots.has(time)) errors.time = 'That time slot is already booked. Please choose another.';
    if (!reason.trim()) errors.reason = 'Please enter the reason for the appointment.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    // Final validation in the Rust core engine (WebAssembly, with an
    // identical JavaScript fallback): past date, configured slot and
    // duplicate active slot rules.
    const validation = await validateBooking({
      doctorId,
      date,
      time,
      reason,
      slotTimes,
      existing: dayAppointments ?? [],
      today: todayISO(),
    });
    if (!validation.ok) {
      setSubmitError(validation.message ?? 'This booking cannot be made.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await dataService.bookAppointment({
        patientId: profile.id,
        doctorId,
        date,
        time,
        reason: reason.trim(),
      });
      setConfirmation(result);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    const { appointment, payment } = confirmation;
    return (
      <div>
        <PageTitle title="Book Appointment" subtitle="Choose a doctor, date and time slot." />
        <section className="card mx-auto max-w-2xl p-6" aria-labelledby="confirmation-heading">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600" aria-hidden />
            <div>
              <h2 id="confirmation-heading" className="text-xl font-bold text-heading">
                Appointment requested
              </h2>
              <p className="mt-1 text-sm text-body/80">
                Your appointment is pending confirmation from the doctor.
              </p>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-heading-2">Appointment ID</dt>
              <dd className="text-body">#{appointment.appointmentId.slice(0, 8)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Doctor</dt>
              <dd className="text-body">
                {appointment.doctorName}
                {appointment.specialization ? ` · ${appointment.specialization}` : ''}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Date &amp; time</dt>
              <dd className="text-body">
                {formatDate(appointment.date)} at {formatTime(appointment.time)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Status</dt>
              <dd>
                <StatusBadge status={appointment.status} />
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Payment amount</dt>
              <dd className="text-body">{formatMoney(payment.amount)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Payment status</dt>
              <dd>
                <StatusBadge status={payment.status} />
              </dd>
            </div>
          </dl>
          <p className="mt-5 rounded-xl border border-line bg-table-head/60 px-4 py-3 text-sm text-body">
            Payment is recorded as pending — pay at the clinic / as instructed; no online payment
            is processed here.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/patient/appointments" className="btn-primary">
              View My Appointments
            </Link>
            <button type="button" className="btn-outline" onClick={resetForm}>
              Book Another
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div>
      <PageTitle title="Book Appointment" subtitle="Choose a doctor, date and time slot." />

      {setupError && (
        <>
          <ErrorBanner message={setupError} />
          <button type="button" className="btn-outline mb-4" onClick={reloadSetup}>
            Try again
          </button>
        </>
      )}
      {submitError && <ErrorBanner message={submitError} />}

      {setupLoading ? (
        <Loading label="Loading doctors and time slots…" />
      ) : (
        <form onSubmit={handleSubmit} className="card mx-auto max-w-2xl space-y-5 p-6" noValidate>
          <Field label="Doctor" htmlFor="book-doctor" error={fieldErrors.doctorId}>
            <select
              id="book-doctor"
              className="input"
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                setTime('');
              }}
              required
            >
              <option value="">Select a doctor</option>
              {doctors.map((d) => (
                <option key={d.doctorId} value={d.doctorId}>
                  {d.fullName} — {d.specialization}
                </option>
              ))}
            </select>
          </Field>
          {doctors.length === 0 && (
            <p className="text-sm text-body/80">No active doctors are available for booking right now.</p>
          )}

          {selectedDoctor && (
            <div className="rounded-xl border border-line bg-table-head/60 px-4 py-3 text-sm">
              <p className="font-semibold text-heading">{selectedDoctor.fullName}</p>
              <dl className="mt-2 grid gap-2 sm:grid-cols-3">
                <div>
                  <dt className="font-semibold text-heading-2">Specialization</dt>
                  <dd className="text-body">{selectedDoctor.specialization}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Qualification</dt>
                  <dd className="text-body">{selectedDoctor.qualification}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Consultation fee</dt>
                  <dd className="text-body">{formatMoney(selectedDoctor.consultationFee)}</dd>
                </div>
              </dl>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Date" htmlFor="book-date" error={fieldErrors.date}>
              <input
                id="book-date"
                type="date"
                className="input"
                value={date}
                min={todayISO()}
                onChange={(e) => {
                  setDate(e.target.value);
                  setTime('');
                }}
                required
              />
            </Field>
            <Field label="Time slot" htmlFor="book-time" error={fieldErrors.time}>
              <select
                id="book-time"
                className="input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              >
                <option value="">Select a time slot</option>
                {slotTimes.map((slot) => {
                  const taken = takenSlots.has(slot);
                  return (
                    <option key={slot} value={slot} disabled={taken}>
                      {formatTime(slot)}
                      {taken ? ' (booked)' : ''}
                    </option>
                  );
                })}
              </select>
            </Field>
          </div>
          {doctorId && date && takenSlots.size > 0 && (
            <p className="text-sm text-body/80">
              Slots marked (booked) are already taken for this doctor on {formatDate(date)}.
            </p>
          )}

          <Field label="Reason for appointment" htmlFor="book-reason" error={fieldErrors.reason}>
            <textarea
              id="book-reason"
              className="input"
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe your symptoms or reason for the visit"
              required
            />
          </Field>

          <button
            type="submit"
            className="btn-primary inline-flex items-center gap-2"
            disabled={submitting || doctors.length === 0}
          >
            <CalendarPlus className="h-4 w-4" aria-hidden />
            {submitting ? 'Booking…' : 'Book Appointment'}
          </button>
        </form>
      )}
    </div>
  );
}
