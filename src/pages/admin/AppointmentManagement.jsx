import { useMemo, useState } from 'react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { allowedTransitions, formatDate, formatTime } from '../../lib/domain';
import { ConfirmDialog, EmptyState, ErrorBanner, Field, Loading, Modal, PageTitle, Pagination, SearchInput, StatusBadge, TableWrap, Td, Th, usePagination, } from '../../components/ui';
const ACTION_LABELS = {
    PENDING: 'Mark Pending',
    CONFIRMED: 'Confirm',
    REJECTED: 'Reject',
    COMPLETED: 'Complete',
    CANCELLED: 'Cancel',
};
export default function AppointmentManagement() {
    const toast = useToast();
    const { data: appointments, loading, error, reload } = useAsync(() => dataService.listAppointments());
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [dateFilter, setDateFilter] = useState('');
    const [viewing, setViewing] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null);
    const [busy, setBusy] = useState(false);
    const filtered = useMemo(() => {
        const all = appointments ?? [];
        const q = search.trim().toLowerCase();
        return all.filter((a) => {
            if (statusFilter !== 'ALL' && a.status !== statusFilter)
                return false;
            if (dateFilter && a.date !== dateFilter)
                return false;
            if (!q)
                return true;
            return [a.appointmentId, a.patientName, a.doctorName, a.reason, a.specialization]
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [appointments, search, statusFilter, dateFilter]);
    const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);
    async function applyStatus(appointment, status) {
        setBusy(true);
        try {
            await dataService.updateAppointmentStatus(appointment.appointmentId, status);
            toast.success(`Appointment for ${appointment.patientName} marked as ${status.toLowerCase()}.`);
            setConfirmAction(null);
            reload();
        }
        catch (err) {
            toast.error(errorMessage(err));
        }
        finally {
            setBusy(false);
        }
    }
    function requestStatus(appointment, status) {
        if (status === 'REJECTED' || status === 'CANCELLED') {
            setConfirmAction({ appointment, status });
        }
        else {
            void applyStatus(appointment, status);
        }
    }
    if (loading)
        return <Loading label="Loading appointments…"/>;
    return (<div>
      <PageTitle title="Appointment Management" subtitle="Confirm, reject, complete or cancel appointments across all doctors."/>
      {error && <ErrorBanner message={error}/>}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search patient, doctor, reason or ID…" label="Search appointments"/>
        </div>
        <div className="w-44">
          <Field label="Status" htmlFor="appt-status-filter">
            <select id="appt-status-filter" className="input" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </Field>
        </div>
        <div className="w-44">
          <Field label="Date" htmlFor="appt-date-filter">
            <input id="appt-date-filter" className="input" type="date" value={dateFilter} onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}/>
          </Field>
        </div>
        {(search || statusFilter !== 'ALL' || dateFilter) && (<button type="button" className="btn-outline" onClick={() => { setSearch(''); setStatusFilter('ALL'); setDateFilter(''); setPage(1); }}>
            Clear Filters
          </button>)}
      </div>

      {filtered.length === 0 ? (<EmptyState title="No appointments found" message="No appointments match the current search and filters."/>) : (<>
          <TableWrap>
            <thead>
              <tr>
                <Th>ID</Th><Th>Patient</Th><Th>Doctor</Th><Th>Date</Th>
                <Th>Time</Th><Th>Reason</Th><Th>Status</Th><Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((a) => (<tr key={a.appointmentId}>
                  <Td className="font-mono text-xs">{a.appointmentId.slice(0, 8)}</Td>
                  <Td className="font-medium text-heading">{a.patientName}</Td>
                  <Td>{a.doctorName}<span className="block text-xs text-body/65">{a.specialization}</span></Td>
                  <Td className="whitespace-nowrap">{formatDate(a.date)}</Td>
                  <Td className="whitespace-nowrap">{formatTime(a.time)}</Td>
                  <Td>{a.reason}</Td>
                  <Td><StatusBadge status={a.status}/></Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setViewing(a)}>
                        Details
                      </button>
                      {allowedTransitions(a.status, 'ADMIN').map((s) => (<button key={s} type="button" className="btn-outline px-2.5 py-1 text-xs" disabled={busy} onClick={() => requestStatus(a, s)}>
                          {ACTION_LABELS[s]}
                        </button>))}
                    </div>
                  </Td>
                </tr>))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageCount={pageCount} onPage={setPage}/>
        </>)}

      <Modal open={viewing !== null} title="Appointment Details" onClose={() => setViewing(null)}>
        {viewing && (<dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold text-heading-2">Appointment ID</dt><dd className="font-mono text-xs break-all">{viewing.appointmentId}</dd></div>
            <div><dt className="font-semibold text-heading-2">Status</dt><dd><StatusBadge status={viewing.status}/></dd></div>
            <div><dt className="font-semibold text-heading-2">Patient</dt><dd>{viewing.patientName}</dd></div>
            <div><dt className="font-semibold text-heading-2">Doctor</dt><dd>{viewing.doctorName} ({viewing.specialization})</dd></div>
            <div><dt className="font-semibold text-heading-2">Date</dt><dd>{formatDate(viewing.date)}</dd></div>
            <div><dt className="font-semibold text-heading-2">Time</dt><dd>{formatTime(viewing.time)}</dd></div>
            <div className="sm:col-span-2"><dt className="font-semibold text-heading-2">Reason</dt><dd>{viewing.reason}</dd></div>
            <div><dt className="font-semibold text-heading-2">Booked on</dt><dd>{formatDate(viewing.createdAt.slice(0, 10))}</dd></div>
            <div><dt className="font-semibold text-heading-2">Last updated</dt><dd>{formatDate(viewing.updatedAt.slice(0, 10))}</dd></div>
          </dl>)}
      </Modal>

      <ConfirmDialog open={confirmAction !== null} title={confirmAction ? `${ACTION_LABELS[confirmAction.status]} appointment?` : ''} message={confirmAction
            ? `This will mark ${confirmAction.appointment.patientName}'s appointment with ${confirmAction.appointment.doctorName} on ${formatDate(confirmAction.appointment.date)} at ${formatTime(confirmAction.appointment.time)} as ${confirmAction.status.toLowerCase()}. This cannot be undone.`
            : ''} confirmLabel={confirmAction ? ACTION_LABELS[confirmAction.status] : 'Confirm'} danger busy={busy} onConfirm={() => confirmAction && void applyStatus(confirmAction.appointment, confirmAction.status)} onCancel={() => setConfirmAction(null)}/>
    </div>);
}
