import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardList, Hourglass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { allowedTransitions, doctorStats, formatDate, formatTime, todayISO } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Loading,
  PageTitle,
  StatCard,
  StatusBadge,
  TableWrap,
  Td,
  Th,
} from '../../components/ui';

/** Quick actions offered on the dashboard (Cancel lives on the appointments page). */
const ACTION_LABEL = {
  CONFIRMED: 'Confirm',
  REJECTED: 'Reject',
  COMPLETED: 'Complete',
};

const ACTION_DONE = {
  CONFIRMED: 'confirmed',
  REJECTED: 'rejected',
  COMPLETED: 'marked completed',
};

export default function DoctorDashboard() {
  const { profile } = useAuth();
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const doctorState = useAsync(
    () => (profile ? dataService.getDoctorByUserId(profile.id) : Promise.resolve(null)),
    [profile?.id],
  );
  const doctor = doctorState.data;
  const doctorId = doctor?.doctorId;

  const appointments = useAsync(
    () =>
      doctorId
        ? dataService.listAppointments({ doctorId })
        : Promise.resolve([]),
    [doctorId],
  );

  const today = todayISO();
  const all = appointments.data ?? [];
  const stats = doctorStats(all, today);
  const todays = all
    .filter((a) => a.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));

  async function act(appointment, status) {
    setBusyId(appointment.appointmentId);
    try {
      await dataService.updateAppointmentStatus(appointment.appointmentId, status);
      toast.success(
        `Appointment for ${appointment.patientName} ${ACTION_DONE[status] ?? 'updated'}.`,
      );
      setRejectTarget(null);
      appointments.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageTitle
        title={`Welcome, ${profile?.fullName ?? 'Doctor'}`}
        subtitle={
          doctor
            ? `${doctor.specialization} · ${formatDate(today)}`
            : `Your schedule at a glance · ${formatDate(today)}`
        }
        actions={
          doctor ? (
            <Link to="/doctor/appointments" className="btn-primary flex items-center gap-1.5">
              All appointments <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : undefined
        }
      />

      {doctorState.loading ? (
        <Loading label="Loading your dashboard…" />
      ) : doctorState.error ? (
        <ErrorBanner message={doctorState.error} />
      ) : !doctor ? (
        <EmptyState
          title="Your doctor profile is not linked yet"
          message={`This account (${profile?.email ?? 'your sign-in email'}) is not linked to a doctor record in the MediConnect directory, so there is no schedule to show. Ask an administrator to create or link your doctor record to this email address. Once it is linked, your appointments, patients and records will appear here.`}
        />
      ) : appointments.loading && !appointments.data ? (
        <Loading label="Loading your appointments…" />
      ) : (
        <>
          {appointments.error && <ErrorBanner message={appointments.error} />}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Today's Appointments"
              value={stats.today}
              icon={<CalendarDays className="h-6 w-6" aria-hidden />}
              hint={formatDate(today)}
            />
            <StatCard
              label="Total Appointments"
              value={stats.total}
              icon={<ClipboardList className="h-6 w-6" aria-hidden />}
              hint="All time"
            />
            <StatCard
              label="Completed"
              value={stats.completed}
              icon={<CheckCircle2 className="h-6 w-6" aria-hidden />}
              hint="Consultations finished"
            />
            <StatCard
              label="Pending Requests"
              value={stats.pending}
              icon={<Hourglass className="h-6 w-6" aria-hidden />}
              hint="Awaiting your confirmation"
            />
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-heading">Today&apos;s appointments</h2>
            <Link
              to="/doctor/appointments"
              className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              View all appointments <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          {todays.length === 0 ? (
            <EmptyState
              title="No appointments today"
              message="You have no appointments scheduled for today. New booking requests will appear here and on the appointments page."
            />
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <Th>ID</Th>
                  <Th>Patient</Th>
                  <Th>Date</Th>
                  <Th>Time</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {todays.map((a) => {
                  const actions = allowedTransitions(a.status, 'DOCTOR').filter(
                    (s) => ACTION_LABEL[s],
                  );
                  const busy = busyId === a.appointmentId;
                  return (
                    <tr key={a.appointmentId}>
                      <Td className="font-mono text-xs whitespace-nowrap">
                        #{a.appointmentId.slice(0, 8)}
                      </Td>
                      <Td className="font-semibold text-heading-2">{a.patientName}</Td>
                      <Td className="whitespace-nowrap">{formatDate(a.date)}</Td>
                      <Td className="whitespace-nowrap">{formatTime(a.time)}</Td>
                      <Td>{a.reason}</Td>
                      <Td>
                        <StatusBadge status={a.status} />
                      </Td>
                      <Td>
                        {actions.length === 0 ? (
                          <span className="text-muted">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {actions.map((status) => (
                              <button
                                key={status}
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  status === 'REJECTED' ? setRejectTarget(a) : void act(a, status)
                                }
                                className={
                                  status === 'CONFIRMED'
                                    ? 'btn-primary px-3 py-1 text-sm'
                                    : status === 'REJECTED'
                                      ? 'rounded-[0.625rem] border border-red-200 bg-white px-3 py-1 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-55'
                                      : 'btn-outline px-3 py-1 text-sm'
                                }
                              >
                                {busy ? 'Working…' : ACTION_LABEL[status]}
                              </button>
                            ))}
                          </div>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
        </>
      )}

      <ConfirmDialog
        open={rejectTarget !== null}
        title="Reject this appointment?"
        message={
          rejectTarget
            ? `${rejectTarget.patientName}'s appointment on ${formatDate(rejectTarget.date)} at ${formatTime(rejectTarget.time)} will be rejected. The patient will see it as rejected and would need to book again.`
            : ''
        }
        confirmLabel="Reject appointment"
        danger
        busy={busyId !== null}
        onConfirm={() => {
          if (rejectTarget) void act(rejectTarget, 'REJECTED');
        }}
        onCancel={() => setRejectTarget(null)}
      />
    </div>
  );
}
