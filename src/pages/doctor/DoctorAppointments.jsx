import { useEffect, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { allowedTransitions, formatDate, formatTime } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Loading,
  Modal,
  PageTitle,
  Pagination,
  SearchInput,
  StatusBadge,
  TableWrap,
  Td,
  Th,
  usePagination,
} from '../../components/ui';

const STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'REJECTED', 'CANCELLED'];

const ACTION_LABEL = {
  CONFIRMED: 'Confirm',
  REJECTED: 'Reject',
  COMPLETED: 'Complete',
  CANCELLED: 'Cancel',
};

const ACTION_DONE = {
  CONFIRMED: 'confirmed',
  REJECTED: 'rejected',
  COMPLETED: 'marked completed',
  CANCELLED: 'cancelled',
};

export default function DoctorAppointments() {
  const { profile } = useAuth();
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [viewing, setViewing] = useState(null);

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

  const all = appointments.data ?? [];
  const query = search.trim().toLowerCase();
  const filtered = all.filter((a) => {
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (dateFilter && a.date !== dateFilter) return false;
    if (
      query &&
      !`${a.patientName} ${a.reason} ${a.appointmentId}`.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, dateFilter, search, setPage]);

  const hasFilters = statusFilter !== 'ALL' || dateFilter !== '' || search.trim() !== '';

  function clearFilters() {
    setStatusFilter('ALL');
    setDateFilter('');
    setSearch('');
  }

  async function act(appointment, status) {
    setBusyId(appointment.appointmentId);
    try {
      await dataService.updateAppointmentStatus(appointment.appointmentId, status);
      toast.success(
        `Appointment for ${appointment.patientName} ${ACTION_DONE[status] ?? 'updated'}.`,
      );
      setPendingAction(null);
      setViewing(null);
      appointments.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function requestAction(appointment, status) {
    if (status === 'REJECTED' || status === 'CANCELLED') {
      setPendingAction({ appointment, status });
    } else {
      void act(appointment, status);
    }
  }

  function actionButtons(a) {
    const actions = allowedTransitions(a.status, 'DOCTOR');
    const busy = busyId === a.appointmentId;
    return (
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className="btn-outline flex items-center gap-1 px-3 py-1 text-sm"
          onClick={() => setViewing(a)}
        >
          <Eye className="h-4 w-4" aria-hidden /> View
        </button>
        {actions.map((status) => (
          <button
            key={status}
            type="button"
            disabled={busy}
            onClick={() => requestAction(a, status)}
            className={
              status === 'CONFIRMED'
                ? 'btn-primary px-3 py-1 text-sm'
                : status === 'REJECTED' || status === 'CANCELLED'
                  ? 'rounded-[0.625rem] border border-red-200 bg-white px-3 py-1 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-55'
                  : 'btn-outline px-3 py-1 text-sm'
            }
          >
            {busy ? 'Working…' : ACTION_LABEL[status]}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div>
      <PageTitle
        title="Appointments"
        subtitle="Confirm, complete, reject or cancel appointments booked with you."
      />

      {doctorState.loading ? (
        <Loading label="Loading your appointments…" />
      ) : doctorState.error ? (
        <ErrorBanner message={doctorState.error} />
      ) : !doctor ? (
        <EmptyState
          title="Your doctor profile is not linked yet"
          message={`This account (${profile?.email ?? 'your sign-in email'}) is not linked to a doctor record in the MediConnect directory, so no appointments can be shown. Ask an administrator to create or link your doctor record to this email address.`}
        />
      ) : (
        <>
          <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_220px_200px_auto] lg:items-end">
            <div>
              <span className="mb-1 block text-sm font-semibold text-heading-2">Search</span>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by patient, reason or ID"
                label="Search appointments"
              />
            </div>
            <Field label="Status" htmlFor="appt-status">
              <select
                id="appt-status"
                className="input"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0) + s.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date" htmlFor="appt-date">
              <input
                id="appt-date"
                type="date"
                className="input"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </Field>
            <button
              type="button"
              className="btn-outline flex items-center justify-center gap-1"
              onClick={clearFilters}
              disabled={!hasFilters}
            >
              <X className="h-4 w-4" aria-hidden /> Clear filters
            </button>
          </div>

          {appointments.error && <ErrorBanner message={appointments.error} />}

          {appointments.loading && !appointments.data ? (
            <Loading label="Loading appointments…" />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={all.length === 0 ? 'No appointments yet' : 'No appointments match'}
              message={
                all.length === 0
                  ? 'Patients have not booked any appointments with you yet. New requests will appear here for you to confirm.'
                  : 'No appointments match the current filters. Try a different status, date or search term, or clear the filters.'
              }
            />
          ) : (
            <>
              <p className="mb-2 text-sm text-body/75">
                Showing {pageItems.length} of {filtered.length}{' '}
                {filtered.length === 1 ? 'appointment' : 'appointments'}
                {hasFilters ? ' matching your filters' : ''}.
              </p>
              <TableWrap>
                <thead>
                  <tr>
                    <Th>Patient</Th>
                    <Th>Date</Th>
                    <Th>Time</Th>
                    <Th>Reason</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((a) => (
                    <tr key={a.appointmentId}>
                      <Td>
                        <span className="font-semibold text-heading-2">{a.patientName}</span>
                        <span className="block font-mono text-xs text-muted">
                          #{a.appointmentId.slice(0, 8)}
                        </span>
                      </Td>
                      <Td className="whitespace-nowrap">{formatDate(a.date)}</Td>
                      <Td className="whitespace-nowrap">{formatTime(a.time)}</Td>
                      <Td>{a.reason}</Td>
                      <Td>
                        <StatusBadge status={a.status} />
                      </Td>
                      <Td>{actionButtons(a)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <Pagination page={page} pageCount={pageCount} onPage={setPage} />
            </>
          )}
        </>
      )}

      <Modal
        open={viewing !== null}
        title="Appointment details"
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-heading-2">Patient</dt>
                <dd>{viewing.patientName}</dd>
              </div>
              <div>
                <dt className="font-semibold text-heading-2">Status</dt>
                <dd>
                  <StatusBadge status={viewing.status} />
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-heading-2">Date</dt>
                <dd>{formatDate(viewing.date)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-heading-2">Time</dt>
                <dd>{formatTime(viewing.time)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-heading-2">Doctor</dt>
                <dd>
                  {viewing.doctorName}
                  {viewing.specialization ? ` · ${viewing.specialization}` : ''}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-heading-2">Booked on</dt>
                <dd>{formatDate(viewing.createdAt.slice(0, 10))}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-heading-2">Reason</dt>
                <dd className="whitespace-pre-wrap">{viewing.reason}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-heading-2">Appointment ID</dt>
                <dd className="font-mono text-xs break-all">{viewing.appointmentId}</dd>
              </div>
            </dl>
            {allowedTransitions(viewing.status, 'DOCTOR').length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="mb-2 text-sm font-semibold text-heading-2">Update this appointment</p>
                <div className="flex flex-wrap gap-1.5">
                  {allowedTransitions(viewing.status, 'DOCTOR').map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={busyId === viewing.appointmentId}
                      onClick={() => requestAction(viewing, status)}
                      className={
                        status === 'CONFIRMED'
                          ? 'btn-primary px-3 py-1 text-sm'
                          : status === 'REJECTED' || status === 'CANCELLED'
                            ? 'rounded-[0.625rem] border border-red-200 bg-white px-3 py-1 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-55'
                            : 'btn-outline px-3 py-1 text-sm'
                      }
                    >
                      {busyId === viewing.appointmentId ? 'Working…' : ACTION_LABEL[status]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction?.status === 'REJECTED'
            ? 'Reject this appointment?'
            : 'Cancel this appointment?'
        }
        message={
          pendingAction
            ? pendingAction.status === 'REJECTED'
              ? `${pendingAction.appointment.patientName}'s appointment on ${formatDate(pendingAction.appointment.date)} at ${formatTime(pendingAction.appointment.time)} will be rejected. The patient will see it as rejected and would need to book again.`
              : `${pendingAction.appointment.patientName}'s appointment on ${formatDate(pendingAction.appointment.date)} at ${formatTime(pendingAction.appointment.time)} will be cancelled. This cannot be undone.`
            : ''
        }
        confirmLabel={
          pendingAction?.status === 'REJECTED' ? 'Reject appointment' : 'Cancel appointment'
        }
        danger
        busy={busyId !== null}
        onConfirm={() => {
          if (pendingAction) void act(pendingAction.appointment, pendingAction.status);
        }}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
