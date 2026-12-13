import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CreditCard, Droplets, IndianRupee, Settings, Stethoscope, TrendingUp, Users, } from 'lucide-react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { allowedTransitions, formatDate, formatMoney, formatTime, todayISO, } from '../../lib/domain';
import { aggregateStats } from '../../services/coreEngine';
import { ConfirmDialog, EmptyState, ErrorBanner, Field, Loading, Modal, PageTitle, Pagination, SearchInput, StatCard, StatusBadge, TableWrap, Td, Th, usePagination, } from '../../components/ui';
const ACTION_LABELS = {
    PENDING: 'Mark Pending',
    CONFIRMED: 'Confirm',
    REJECTED: 'Reject',
    COMPLETED: 'Complete',
    CANCELLED: 'Cancel',
};
const MANAGEMENT_LINKS = [
    { to: '/admin/patients', label: 'Patient Management', icon: Users, hint: 'View, edit, activate patients' },
    { to: '/admin/doctors', label: 'Doctor Management', icon: Stethoscope, hint: 'Add and manage doctors' },
    { to: '/admin/appointments', label: 'Appointment Management', icon: CalendarDays, hint: 'Confirm, reject, complete' },
    { to: '/admin/payments', label: 'Payment Management', icon: CreditCard, hint: 'Manual payment records' },
    { to: '/admin/revenue', label: 'Revenue Reports', icon: TrendingUp, hint: 'Collected revenue (Paid only)' },
    { to: '/admin/donors', label: 'Donor Management', icon: Droplets, hint: 'Blood donor directory' },
    { to: '/admin/settings', label: 'System Settings', icon: Settings, hint: 'App details and time slots' },
];
export default function AdminDashboard() {
    const toast = useToast();
    const { data, loading, error, reload } = useAsync(async () => {
        const [patients, doctors, appointments, payments] = await Promise.all([
            dataService.listProfiles('PATIENT'),
            dataService.listDoctors(),
            dataService.listAppointments(),
            dataService.listPayments(),
        ]);
        // Revenue/appointment aggregation runs in the Rust core engine
        // (WebAssembly), with an identical JavaScript fallback.
        const stats = await aggregateStats({ payments, appointments, today: todayISO() });
        return { patients, doctors, appointments, payments, stats };
    });
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [viewing, setViewing] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null);
    const [busy, setBusy] = useState(false);
    const filtered = useMemo(() => {
        const all = data?.appointments ?? [];
        const q = search.trim().toLowerCase();
        return all.filter((a) => {
            if (statusFilter !== 'ALL' && a.status !== statusFilter)
                return false;
            if (!q)
                return true;
            return [a.appointmentId, a.patientName, a.doctorName, a.reason, a.specialization]
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [data, search, statusFilter]);
    const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);
    async function applyStatus(appointment, status) {
        setBusy(true);
        try {
            await dataService.updateAppointmentStatus(appointment.appointmentId, status);
            toast.success(`Appointment marked as ${status.toLowerCase()}.`);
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
        return <Loading label="Loading admin dashboard…"/>;
    if (error || !data)
        return <ErrorBanner message={error ?? 'Could not load the dashboard.'}/>;
    const revenue = data.stats.revenue;
    return (<div>
      <PageTitle title="Admin Dashboard" subtitle="Overview of patients, doctors, appointments and collected revenue."/>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Patients" value={data.patients.length} icon={<Users className="h-6 w-6" aria-hidden/>}/>
        <StatCard label="Total Doctors" value={data.doctors.length} icon={<Stethoscope className="h-6 w-6" aria-hidden/>}/>
        <StatCard label="Total Appointments" value={data.appointments.length} icon={<CalendarDays className="h-6 w-6" aria-hidden/>}/>
        <StatCard label="Total Revenue" value={formatMoney(revenue.collected)} icon={<IndianRupee className="h-6 w-6" aria-hidden/>} hint={`${revenue.paidCount} paid payment${revenue.paidCount === 1 ? '' : 's'} (Paid only)`}/>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Management</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {MANAGEMENT_LINKS.map(({ to, label, icon: Icon, hint }) => (<Link key={to} to={to} className="card block p-5 transition hover:shadow-md">
            <Icon className="h-7 w-7 text-primary" aria-hidden/>
            <p className="mt-3 font-semibold text-heading">{label}</p>
            <p className="mt-1 text-sm text-body/75">{hint}</p>
          </Link>))}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Appointment Overview</h2>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search patient, doctor, reason or ID…" label="Search appointments"/>
        </div>
        <div className="w-48">
          <Field label="Status" htmlFor="admin-dash-status">
            <select id="admin-dash-status" className="input" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </Field>
        </div>
      </div>

      {filtered.length === 0 ? (<EmptyState title="No appointments found" message="No appointments match the current search and status filter."/>) : (<>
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
                        View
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
            ? `This will mark ${confirmAction.appointment.patientName}'s appointment with ${confirmAction.appointment.doctorName} on ${formatDate(confirmAction.appointment.date)} as ${confirmAction.status.toLowerCase()}.`
            : ''} confirmLabel={confirmAction ? ACTION_LABELS[confirmAction.status] : 'Confirm'} danger busy={busy} onConfirm={() => confirmAction && void applyStatus(confirmAction.appointment, confirmAction.status)} onCancel={() => setConfirmAction(null)}/>
    </div>);
}
