import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Eye, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { canCancel, formatDate, formatTime } from '../../lib/domain';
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

const STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED'];

export default function MyAppointments() {
  const { profile } = useAuth();
  const toast = useToast();
  const patientId = profile?.id ?? '';
  const [status, setStatus] = useState('ALL');
  const [date, setDate] = useState('');
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const { data, loading, error, reload } = useAsync(
    () =>
      dataService.listAppointments({
        patientId,
        status,
        date: date || undefined,
        search: search.trim() || undefined,
      }),
    [patientId, status, date, search],
  );

  const appointments = [...(data ?? [])].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
  );
  const { page, setPage, pageCount, pageItems } = usePagination(appointments, 10);

  if (!profile) return <Loading label="Loading your appointments…" />;

  async function confirmCancel() {
    if (!cancelling) return;
    setCancelBusy(true);
    try {
      await dataService.updateAppointmentStatus(cancelling.appointmentId, 'CANCELLED');
      toast.success('Appointment cancelled.');
      setCancelling(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCancelBusy(false);
    }
  }

  const hasFilters = status !== 'ALL' || date !== '' || search.trim() !== '';

  return (
    <div>
      <PageTitle
        title="My Appointments"
        subtitle="View, track and cancel your appointments."
        actions={
          <Link to="/patient/book" className="btn-primary inline-flex items-center gap-2">
            <CalendarPlus className="h-4 w-4" aria-hidden /> Book Appointment
          </Link>
        }
      />

      <div className="card mb-5 grid gap-4 p-4 sm:grid-cols-3">
        <Field label="Status" htmlFor="appt-status-filter">
          <select
            id="appt-status-filter"
            className="input"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date" htmlFor="appt-date-filter">
          <input
            id="appt-date-filter"
            type="date"
            className="input"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <Field label="Search" htmlFor="appt-search">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search doctor, specialization or reason"
            label="Search appointments"
          />
        </Field>
      </div>

      {error && (
        <>
          <ErrorBanner message={error} />
          <button type="button" className="btn-outline mb-4" onClick={reload}>
            Try again
          </button>
        </>
      )}

      {loading ? (
        <Loading label="Loading your appointments…" />
      ) : appointments.length === 0 ? (
        <div>
          <EmptyState
            title={hasFilters ? 'No appointments match your filters' : 'No appointments yet'}
            message={
              hasFilters
                ? 'Try clearing the status, date or search filters.'
                : 'You have not booked any appointments yet. Book one with a doctor to get started.'
            }
          />
          {!hasFilters && (
            <div className="mt-3 text-center">
              <Link to="/patient/book" className="btn-primary inline-flex items-center gap-2">
                <CalendarPlus className="h-4 w-4" aria-hidden /> Book an appointment
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          <TableWrap>
            <thead>
              <tr>
                <Th>ID</Th>
                <Th>Doctor</Th>
                <Th>Specialization</Th>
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
                  <Td className="whitespace-nowrap">#{a.appointmentId.slice(0, 8)}</Td>
                  <Td className="font-semibold text-heading">{a.doctorName}</Td>
                  <Td>{a.specialization}</Td>
                  <Td className="whitespace-nowrap">{formatDate(a.date)}</Td>
                  <Td className="whitespace-nowrap">{formatTime(a.time)}</Td>
                  <Td className="max-w-[220px]">{a.reason}</Td>
                  <Td>
                    <StatusBadge status={a.status} />
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-outline inline-flex items-center gap-1 px-2.5 py-1 text-sm"
                        onClick={() => setViewing(a)}
                      >
                        <Eye className="h-4 w-4" aria-hidden /> View
                      </button>
                      {canCancel(a) && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-[0.625rem] border border-red-300 px-2.5 py-1 text-sm font-semibold text-red-700 hover:bg-red-50"
                          onClick={() => setCancelling(a)}
                        >
                          <XCircle className="h-4 w-4" aria-hidden /> Cancel
                        </button>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} />
        </>
      )}

      <Modal
        open={viewing !== null}
        title="Appointment details"
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-heading-2">Appointment ID</dt>
              <dd className="break-all text-body">{viewing.appointmentId}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Status</dt>
              <dd>
                <StatusBadge status={viewing.status} />
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Doctor</dt>
              <dd className="text-body">{viewing.doctorName}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Specialization</dt>
              <dd className="text-body">{viewing.specialization}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Date</dt>
              <dd className="text-body">{formatDate(viewing.date)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Time</dt>
              <dd className="text-body">{formatTime(viewing.time)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-semibold text-heading-2">Reason</dt>
              <dd className="text-body">{viewing.reason}</dd>
            </div>
            <div>
              <dt className="font-semibold text-heading-2">Booked on</dt>
              <dd className="text-body">{formatDate(viewing.createdAt.slice(0, 10))}</dd>
            </div>
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this appointment?"
        message={
          cancelling
            ? `Your appointment with ${cancelling.doctorName} on ${formatDate(cancelling.date)} at ${formatTime(cancelling.time)} will be cancelled. This cannot be undone.`
            : ''
        }
        confirmLabel="Cancel appointment"
        danger
        busy={cancelBusy}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      />
    </div>
  );
}
