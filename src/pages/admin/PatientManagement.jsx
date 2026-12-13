import { useMemo, useState } from 'react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { formatDate, formatMoney, formatTime } from '../../lib/domain';
import { ConfirmDialog, EmptyState, ErrorBanner, Field, Loading, Modal, PageTitle, Pagination, SearchInput, StatusBadge, TableWrap, Td, Th, usePagination, } from '../../components/ui';
export default function PatientManagement() {
    const toast = useToast();
    const { data: patients, loading, error, reload } = useAsync(() => dataService.listProfiles('PATIENT'));
    const [search, setSearch] = useState('');
    const [viewing, setViewing] = useState(null);
    const [editing, setEditing] = useState(null);
    const [editName, setEditName] = useState('');
    const [editPhone, setEditPhone] = useState('');
    const [toggling, setToggling] = useState(null);
    const [busy, setBusy] = useState(false);
    const history = useAsync(() => viewing
        ? dataService.listAppointments({ patientId: viewing.id })
        : Promise.resolve([]), [viewing?.id]);
    const records = useAsync(() => viewing
        ? dataService.listRecords({ patientId: viewing.id })
        : Promise.resolve([]), [viewing?.id]);
    const payments = useAsync(() => viewing
        ? dataService.listPayments({ patientId: viewing.id })
        : Promise.resolve([]), [viewing?.id]);
    const filtered = useMemo(() => {
        const all = patients ?? [];
        const q = search.trim().toLowerCase();
        if (!q)
            return all;
        return all.filter((p) => [p.fullName, p.email, p.phone].join(' ').toLowerCase().includes(q));
    }, [patients, search]);
    const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);
    function openEdit(patient) {
        setEditing(patient);
        setEditName(patient.fullName);
        setEditPhone(patient.phone);
    }
    async function saveEdit(e) {
        e.preventDefault();
        if (!editing)
            return;
        if (!editName.trim()) {
            toast.error('Full name cannot be empty.');
            return;
        }
        setBusy(true);
        try {
            await dataService.adminUpdateProfile(editing.id, {
                fullName: editName.trim(),
                phone: editPhone.trim(),
            });
            toast.success(`Updated ${editName.trim()}'s details.`);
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
    async function toggleActive() {
        if (!toggling)
            return;
        setBusy(true);
        try {
            await dataService.adminUpdateProfile(toggling.id, { isActive: !toggling.isActive });
            toast.success(toggling.isActive
                ? `${toggling.fullName} has been deactivated.`
                : `${toggling.fullName} has been activated.`);
            setToggling(null);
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
        return <Loading label="Loading patients…"/>;
    return (<div>
      <PageTitle title="Patient Management" subtitle="Every registered patient and all their data — appointments, records, and payments. View, edit and activate or deactivate patient accounts. Passwords are never shown."/>
      {error && <ErrorBanner message={error}/>}

      <div className="mb-4 max-w-md">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, email or phone…" label="Search patients"/>
      </div>

      {filtered.length === 0 ? (<EmptyState title="No patients found" message={search ? 'No patients match your search.' : 'No patient accounts exist yet.'}/>) : (<>
          <TableWrap>
            <thead>
              <tr>
                <Th>Name</Th><Th>Email</Th><Th>Phone</Th>
                <Th>Status</Th><Th>Joined</Th><Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((p) => (<tr key={p.id}>
                  <Td className="font-medium text-heading">{p.fullName}</Td>
                  <Td>{p.email}</Td>
                  <Td className="whitespace-nowrap">{p.phone || '—'}</Td>
                  <Td><StatusBadge status={p.isActive ? 'ACTIVE' : 'INACTIVE'}/></Td>
                  <Td className="whitespace-nowrap">{formatDate(p.createdAt.slice(0, 10))}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setViewing(p)}>
                        View
                      </button>
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => openEdit(p)}>
                        Edit
                      </button>
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setToggling(p)}>
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </Td>
                </tr>))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageCount={pageCount} onPage={setPage}/>
        </>)}

      <Modal open={viewing !== null} title={viewing ? `Patient: ${viewing.fullName}` : 'Patient'} onClose={() => setViewing(null)}>
        {viewing && (<div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold text-heading-2">Full name</dt><dd>{viewing.fullName}</dd></div>
              <div><dt className="font-semibold text-heading-2">Email</dt><dd>{viewing.email}</dd></div>
              <div><dt className="font-semibold text-heading-2">Phone</dt><dd>{viewing.phone || '—'}</dd></div>
              <div>
                <dt className="font-semibold text-heading-2">Account status</dt>
                <dd><StatusBadge status={viewing.isActive ? 'ACTIVE' : 'INACTIVE'}/></dd>
              </div>
              <div><dt className="font-semibold text-heading-2">Joined</dt><dd>{formatDate(viewing.createdAt.slice(0, 10))}</dd></div>
            </dl>

            <h3 className="mt-6 mb-2 font-semibold text-heading">Appointment History</h3>
            {history.loading ? (<Loading label="Loading appointment history…"/>) : history.error ? (<ErrorBanner message={history.error}/>) : !history.data || history.data.length === 0 ? (<p className="text-sm text-body/75">This patient has no appointments yet.</p>) : (<ul className="divide-y divide-line rounded-xl border border-line">
                {history.data.map((a) => (<li key={a.appointmentId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium text-heading">{a.doctorName} · {a.specialization}</p>
                      <p className="text-body/75">
                        {formatDate(a.date)} at {formatTime(a.time)} — {a.reason}
                      </p>
                    </div>
                    <StatusBadge status={a.status}/>
                  </li>))}
              </ul>)}

            <h3 className="mt-6 mb-2 font-semibold text-heading">Medical Records</h3>
            {records.loading ? (<Loading label="Loading medical records…"/>) : records.error ? (<ErrorBanner message={records.error}/>) : !records.data || records.data.length === 0 ? (<p className="text-sm text-body/75">No medical records for this patient yet.</p>) : (<ul className="divide-y divide-line rounded-xl border border-line">
                {records.data.map((r) => (<li key={r.recordId} className="px-4 py-3 text-sm">
                    <p className="font-medium text-heading">{r.diagnosis}</p>
                    <p className="text-body/75">
                      {r.doctorName} · {formatDate(r.recordDate)}
                      {r.prescription ? ` · Prescription: ${r.prescription}` : ''}
                      {r.notes ? ` · Notes: ${r.notes}` : ''}
                    </p>
                  </li>))}
              </ul>)}

            <h3 className="mt-6 mb-2 font-semibold text-heading">Payments</h3>
            {payments.loading ? (<Loading label="Loading payments…"/>) : payments.error ? (<ErrorBanner message={payments.error}/>) : !payments.data || payments.data.length === 0 ? (<p className="text-sm text-body/75">No payments for this patient yet.</p>) : (<ul className="divide-y divide-line rounded-xl border border-line">
                {payments.data.map((pay) => (<li key={pay.paymentId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium text-heading">{formatMoney(pay.amount)} · {pay.doctorName}</p>
                      <p className="text-body/75">
                        {formatDate(pay.appointmentDate)}{pay.method ? ` · ${pay.method}` : ''}
                        {pay.transactionReference ? ` · ${pay.transactionReference}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={pay.status}/>
                  </li>))}
              </ul>)}
          </div>)}
      </Modal>

      <Modal open={editing !== null} title={editing ? `Edit Patient: ${editing.fullName}` : 'Edit Patient'} onClose={() => setEditing(null)}>
        {editing && (<form onSubmit={saveEdit} className="grid gap-4">
            <Field label="Full name" htmlFor="patient-edit-name">
              <input id="patient-edit-name" className="input" value={editName} onChange={(e) => setEditName(e.target.value)} required/>
            </Field>
            <Field label="Phone" htmlFor="patient-edit-phone">
              <input id="patient-edit-phone" className="input" type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)}/>
            </Field>
            <p className="text-sm text-body/75">
              Email ({editing.email}) cannot be changed here, and passwords are never visible to admins.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => setEditing(null)} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>)}
      </Modal>

      <ConfirmDialog open={toggling !== null} title={toggling?.isActive ? 'Deactivate patient?' : 'Activate patient?'} message={toggling
            ? toggling.isActive
                ? `${toggling.fullName} will no longer be able to use their account until reactivated. Their records are kept.`
                : `${toggling.fullName}'s account will become active again.`
            : ''} confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'} danger={toggling?.isActive ?? false} busy={busy} onConfirm={() => void toggleActive()} onCancel={() => setToggling(null)}/>
    </div>);
}
