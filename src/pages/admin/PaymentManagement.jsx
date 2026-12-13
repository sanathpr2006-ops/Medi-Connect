import { useMemo, useState } from 'react';
import { BadgeIndianRupee, Check, CircleAlert, Clock, RotateCcw, X } from 'lucide-react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { computeRevenue, formatDate, formatMoney } from '../../lib/domain';
import { ConfirmDialog, EmptyState, ErrorBanner, Field, Loading, Modal, PageTitle, Pagination, SearchInput, StatCard, StatusBadge, TableWrap, Td, Th, usePagination, } from '../../components/ui';
export default function PaymentManagement() {
    const toast = useToast();
    const { data: payments, loading, error, reload } = useAsync(() => dataService.listPayments());
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [editing, setEditing] = useState(null);
    const [editStatus, setEditStatus] = useState('PENDING');
    const [editMethod, setEditMethod] = useState('');
    const [editReference, setEditReference] = useState('');
    const [busy, setBusy] = useState(false);
    const [deciding, setDeciding] = useState(null); // { payment, action: 'approve' | 'reject' }
    const pendingApprovals = (payments ?? []).filter((p) => p.status === 'PENDING');
    async function decidePayment() {
        if (!deciding)
            return;
        const { payment, action } = deciding;
        setBusy(true);
        try {
            await dataService.updatePayment(payment.paymentId, action === 'approve'
                ? {
                    status: 'PAID',
                    method: payment.method || 'Approved by admin',
                    transactionReference: payment.transactionReference || `ADM-${payment.paymentId.slice(0, 8).toUpperCase()}`,
                }
                : { status: 'FAILED' });
            toast.success(action === 'approve'
                ? `Payment approved: ${formatMoney(payment.amount)} from ${payment.patientName} marked paid.`
                : `Payment rejected: ${formatMoney(payment.amount)} from ${payment.patientName} marked failed.`);
            setDeciding(null);
            reload();
        }
        catch (err) {
            toast.error(errorMessage(err));
        }
        finally {
            setBusy(false);
        }
    }
    const filtered = useMemo(() => {
        const all = payments ?? [];
        const q = search.trim().toLowerCase();
        return all.filter((p) => {
            if (statusFilter !== 'ALL' && p.status !== statusFilter)
                return false;
            if (!q)
                return true;
            return [p.paymentId, p.appointmentId, p.patientName, p.doctorName, p.transactionReference, p.method]
                .join(' ')
                .toLowerCase()
                .includes(q);
        });
    }, [payments, search, statusFilter]);
    const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);
    function openEdit(payment) {
        setEditing(payment);
        setEditStatus(payment.status);
        setEditMethod(payment.method);
        setEditReference(payment.transactionReference);
    }
    async function saveEdit(e) {
        e.preventDefault();
        if (!editing)
            return;
        setBusy(true);
        try {
            await dataService.updatePayment(editing.paymentId, {
                status: editStatus,
                method: editMethod.trim(),
                transactionReference: editReference.trim(),
            });
            toast.success(`Payment record updated to ${editStatus.toLowerCase()}.`);
            setEditing(null);
            reload();
        }
        catch (err) {
            toast.error(errorMessage(err));
        }
        finally {
            setBusy(false);
        }
    }
    if (loading)
        return <Loading label="Loading payments…"/>;
    const summary = computeRevenue(payments ?? []);
    return (<div>
      <PageTitle title="Payment Management" subtitle="Track consultation fee payment records for every appointment."/>
      {error && <ErrorBanner message={error}/>}

      <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">
        Record payment status manually. No payment gateway is connected; marking Paid only
        updates the record. No money is collected or moved by this app.
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected (Paid)" value={formatMoney(summary.collected)} icon={<BadgeIndianRupee className="h-6 w-6" aria-hidden/>} hint={`${summary.paidCount} paid payment${summary.paidCount === 1 ? '' : 's'}`}/>
        <StatCard label="Pending" value={formatMoney(summary.pending)} icon={<Clock className="h-6 w-6" aria-hidden/>}/>
        <StatCard label="Failed" value={formatMoney(summary.failed)} icon={<CircleAlert className="h-6 w-6" aria-hidden/>}/>
        <StatCard label="Refunded" value={formatMoney(summary.refunded)} icon={<RotateCcw className="h-6 w-6" aria-hidden/>}/>
      </div>

      <section aria-label="Pending payment approvals" className="mt-6 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-bold text-heading">
          Pending Payment Approvals{' '}
          <span className="ml-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-semibold text-amber-900">
            {pendingApprovals.length}
          </span>
        </h2>
        <p className="mt-1 text-sm text-body/75">
          Approve a pending payment to mark it paid, or reject it to mark it failed. The patient
          sees the updated status immediately.
        </p>
        {pendingApprovals.length === 0 ? (
          <p className="mt-3 text-sm font-medium text-body/75">No payments waiting for approval.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {pendingApprovals.map((p) => (
              <li key={p.paymentId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold text-heading">{p.patientName}</p>
                  <p className="text-sm text-body/75">
                    {p.doctorName} · {formatDate(p.appointmentDate)} ·{' '}
                    <span className="font-mono text-xs">{p.paymentId.slice(0, 8)}</span>
                  </p>
                </div>
                <p className="text-lg font-bold text-heading">{formatMoney(p.amount)}</p>
                <StatusBadge status={p.status}/>
                <div className="flex gap-2">
                  <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={busy}
                    onClick={() => setDeciding({ payment: p, action: 'approve' })}>
                    <Check className="h-4 w-4" aria-hidden/> Approve
                  </button>
                  <button type="button" className="btn-outline px-3 py-1.5 text-sm text-red-700" disabled={busy}
                    onClick={() => setDeciding({ payment: p, action: 'reject' })}>
                    <X className="h-4 w-4" aria-hidden/> Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search patient, doctor, appointment ID or reference…" label="Search payments"/>
        </div>
        <div className="w-44">
          <Field label="Status" htmlFor="payment-status-filter">
            <select id="payment-status-filter" className="input" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </Field>
        </div>
      </div>

      {filtered.length === 0 ? (<EmptyState title="No payments found" message="No payment records match the current search and status filter."/>) : (<>
          <TableWrap>
            <thead>
              <tr>
                <Th>Payment ID</Th><Th>Appointment ID</Th><Th>Patient</Th><Th>Doctor</Th>
                <Th>Date</Th><Th>Amount</Th><Th>Method</Th><Th>Reference</Th>
                <Th>Status</Th><Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((p) => (<tr key={p.paymentId}>
                  <Td className="font-mono text-xs">{p.paymentId.slice(0, 8)}</Td>
                  <Td className="font-mono text-xs">{p.appointmentId.slice(0, 8)}</Td>
                  <Td className="font-medium text-heading">{p.patientName}</Td>
                  <Td>{p.doctorName}</Td>
                  <Td className="whitespace-nowrap">{formatDate(p.appointmentDate)}</Td>
                  <Td className="whitespace-nowrap font-medium">{formatMoney(p.amount)}</Td>
                  <Td>{p.method || '—'}</Td>
                  <Td className="font-mono text-xs">{p.transactionReference || '—'}</Td>
                  <Td><StatusBadge status={p.status}/></Td>
                  <Td>
                    <button type="button" className="btn-outline px-2.5 py-1 text-xs whitespace-nowrap" onClick={() => openEdit(p)}>
                      Update Record
                    </button>
                  </Td>
                </tr>))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageCount={pageCount} onPage={setPage}/>
        </>)}

      <Modal open={editing !== null} title="Update Payment Record" onClose={() => setEditing(null)}>
        {editing && (<form onSubmit={saveEdit} className="grid gap-4">
            <dl className="grid gap-2 rounded-xl border border-line bg-table-head px-4 py-3 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold text-heading-2">Patient</dt><dd>{editing.patientName}</dd></div>
              <div><dt className="font-semibold text-heading-2">Doctor</dt><dd>{editing.doctorName}</dd></div>
              <div><dt className="font-semibold text-heading-2">Appointment date</dt><dd>{formatDate(editing.appointmentDate)}</dd></div>
              <div><dt className="font-semibold text-heading-2">Amount</dt><dd>{formatMoney(editing.amount)}</dd></div>
            </dl>
            <Field label="Payment status" htmlFor="payment-edit-status">
              <select id="payment-edit-status" className="input" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </Field>
            <Field label="Payment method" htmlFor="payment-edit-method">
              <input id="payment-edit-method" className="input" value={editMethod} onChange={(e) => setEditMethod(e.target.value)} placeholder="e.g. Cash, UPI, Card at clinic"/>
            </Field>
            <Field label="Transaction reference" htmlFor="payment-edit-reference">
              <input id="payment-edit-reference" className="input" value={editReference} onChange={(e) => setEditReference(e.target.value)} placeholder="Receipt / UPI reference, if any"/>
            </Field>
            <p className="text-sm text-body/75">
              This only updates the record. No payment gateway is connected and no money moves.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => setEditing(null)} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save Record'}
              </button>
            </div>
          </form>)}
      </Modal>

      <ConfirmDialog
        open={deciding !== null}
        title={deciding?.action === 'approve' ? 'Approve this payment?' : 'Reject this payment?'}
        message={deciding
          ? deciding.action === 'approve'
            ? `${formatMoney(deciding.payment.amount)} from ${deciding.payment.patientName} will be marked PAID and counted in revenue. This updates the record only; no money moves.`
            : `${formatMoney(deciding.payment.amount)} from ${deciding.payment.patientName} will be marked FAILED. The patient will see the rejected status.`
          : ''}
        confirmLabel={deciding?.action === 'approve' ? 'Approve Payment' : 'Reject Payment'}
        busy={busy}
        onConfirm={decidePayment}
        danger={deciding?.action === 'reject'}
        onCancel={() => setDeciding(null)}
      />
    </div>);
}
