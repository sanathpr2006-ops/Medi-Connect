import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { dataService, isDemoMode } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { formatDate, formatMoney, formatTime, isValidEmail, passwordProblems } from '../../lib/domain';
import { ConfirmDialog, EmptyState, ErrorBanner, Field, Loading, Modal, PageTitle, Pagination, SearchInput, StatusBadge, TableWrap, Td, Th, usePagination, } from '../../components/ui';
const EMPTY_FORM = {
    fullName: '',
    email: '',
    phone: '',
    specialization: '',
    qualification: '',
    experience: '',
    consultationFee: '',
    isAvailable: true,
    password: '',
};
function formFromDoctor(d) {
    return {
        fullName: d.fullName,
        email: d.email,
        phone: d.phone,
        specialization: d.specialization,
        qualification: d.qualification,
        experience: String(d.experience),
        consultationFee: String(d.consultationFee),
        isAvailable: d.isAvailable,
        password: '',
    };
}
function validateForm(form, requirePassword) {
    if (!form.fullName.trim())
        return 'Please enter the doctor’s full name.';
    if (!isValidEmail(form.email))
        return 'Please enter a valid email address.';
    if (!form.specialization.trim())
        return 'Please enter a specialization.';
    if (!form.qualification.trim())
        return 'Please enter a qualification.';
    const experience = Number(form.experience);
    if (form.experience.trim() === '' || Number.isNaN(experience) || experience < 0) {
        return 'Experience must be a number of years (0 or more).';
    }
    const fee = Number(form.consultationFee);
    if (form.consultationFee.trim() === '' || Number.isNaN(fee) || fee < 0) {
        return 'Consultation fee must be an amount (0 or more).';
    }
    if (requirePassword) {
        const problems = passwordProblems(form.password);
        if (problems.length > 0) {
            return `Temporary password needs ${problems.join(', ')}.`;
        }
    }
    return null;
}
function toInput(form) {
    return {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        specialization: form.specialization.trim(),
        qualification: form.qualification.trim(),
        experience: Number(form.experience),
        consultationFee: Number(form.consultationFee),
        isAvailable: form.isAvailable,
    };
}
export default function DoctorManagement() {
    const toast = useToast();
    const { data: doctors, loading, error, reload } = useAsync(() => dataService.listDoctors());
    const [search, setSearch] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [addForm, setAddForm] = useState(EMPTY_FORM);
    const [editing, setEditing] = useState(null);
    const [editForm, setEditForm] = useState(EMPTY_FORM);
    const [historyDoctor, setHistoryDoctor] = useState(null);
    const [toggling, setToggling] = useState(null);
    const [busy, setBusy] = useState(false);
    const history = useAsync(() => historyDoctor
        ? dataService.listAppointments({ doctorId: historyDoctor.doctorId })
        : Promise.resolve([]), [historyDoctor?.doctorId]);
    const filtered = useMemo(() => {
        const all = doctors ?? [];
        const q = search.trim().toLowerCase();
        if (!q)
            return all;
        return all.filter((d) => [d.fullName, d.specialization, d.email].join(' ').toLowerCase().includes(q));
    }, [doctors, search]);
    const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);
    async function submitAdd(e) {
        e.preventDefault();
        const problem = validateForm(addForm, isDemoMode);
        if (problem) {
            toast.error(problem);
            return;
        }
        setBusy(true);
        try {
            const { message } = await dataService.adminCreateDoctor({
                ...toInput(addForm),
                ...(isDemoMode ? { password: addForm.password } : {}),
            });
            toast.success(message);
            setAddOpen(false);
            setAddForm(EMPTY_FORM);
            reload();
        }
        catch (err) {
            toast.error(errorMessage(err));
        }
        finally {
            setBusy(false);
        }
    }
    async function submitEdit(e) {
        e.preventDefault();
        if (!editing)
            return;
        const problem = validateForm(editForm, false);
        if (problem) {
            toast.error(problem);
            return;
        }
        setBusy(true);
        try {
            await dataService.updateDoctorProfile(editing.doctorId, toInput(editForm));
            toast.success(`Updated Dr. ${editForm.fullName.trim()}'s profile.`);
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
    async function toggleAvailability(doctor) {
        setBusy(true);
        try {
            await dataService.updateDoctorProfile(doctor.doctorId, {
                isAvailable: !doctor.isAvailable,
            });
            toast.success(doctor.isAvailable
                ? `${doctor.fullName} is now unavailable for new bookings.`
                : `${doctor.fullName} is now available for bookings.`);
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
            await dataService.adminSetDoctorActive(toggling.doctorId, !toggling.isActive);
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
    function renderFormFields(form, setForm, prefix, includePassword) {
        const set = (patch) => setForm({ ...form, ...patch });
        return (<div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor={`${prefix}-name`}>
          <input id={`${prefix}-name`} className="input" value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} required/>
        </Field>
        <Field label="Email" htmlFor={`${prefix}-email`}>
          <input id={`${prefix}-email`} className="input" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} required/>
        </Field>
        <Field label="Phone" htmlFor={`${prefix}-phone`}>
          <input id={`${prefix}-phone`} className="input" type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })}/>
        </Field>
        <Field label="Specialization" htmlFor={`${prefix}-specialization`}>
          <input id={`${prefix}-specialization`} className="input" value={form.specialization} onChange={(e) => set({ specialization: e.target.value })} required/>
        </Field>
        <Field label="Qualification" htmlFor={`${prefix}-qualification`}>
          <input id={`${prefix}-qualification`} className="input" value={form.qualification} onChange={(e) => set({ qualification: e.target.value })} required/>
        </Field>
        <Field label="Experience (years)" htmlFor={`${prefix}-experience`}>
          <input id={`${prefix}-experience`} className="input" type="number" min="0" step="1" value={form.experience} onChange={(e) => set({ experience: e.target.value })} required/>
        </Field>
        <Field label="Consultation fee (₹)" htmlFor={`${prefix}-fee`}>
          <input id={`${prefix}-fee`} className="input" type="number" min="0" step="any" value={form.consultationFee} onChange={(e) => set({ consultationFee: e.target.value })} required/>
        </Field>
        <Field label="Availability" htmlFor={`${prefix}-availability`}>
          <select id={`${prefix}-availability`} className="input" value={form.isAvailable ? 'available' : 'unavailable'} onChange={(e) => set({ isAvailable: e.target.value === 'available' })}>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </Field>
        {includePassword && (<div className="sm:col-span-2">
            <Field label="Temporary password" htmlFor={`${prefix}-password`}>
              <input id={`${prefix}-password`} className="input" type="password" value={form.password} onChange={(e) => set({ password: e.target.value })} required autoComplete="new-password"/>
            </Field>
            <p className="mt-1 text-sm text-body/75">
              Demo mode only: this creates a local sign-in account for the doctor with this
              temporary password. Share it with the doctor so they can sign in.
            </p>
          </div>)}
      </div>);
    }
    if (loading)
        return <Loading label="Loading doctors…"/>;
    return (<div>
      <PageTitle title="Doctor Management" subtitle="Add doctors, update profiles, availability and account status." actions={<button type="button" className="btn-primary flex items-center gap-1.5" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden/> Add Doctor
          </button>}/>
      {error && <ErrorBanner message={error}/>}

      <div className="mb-4 max-w-md">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, specialization or email…" label="Search doctors"/>
      </div>

      {filtered.length === 0 ? (<EmptyState title="No doctors found" message={search ? 'No doctors match your search.' : 'No doctors exist yet. Use Add Doctor to create one.'}/>) : (<>
          <TableWrap>
            <thead>
              <tr>
                <Th>Name</Th><Th>Specialization</Th><Th>Qualification</Th>
                <Th>Experience</Th><Th>Fee</Th><Th>Availability</Th>
                <Th>Account</Th><Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((d) => (<tr key={d.doctorId}>
                  <Td>
                    <span className="font-medium text-heading">{d.fullName}</span>
                    <span className="block text-xs text-body/65">{d.email}</span>
                  </Td>
                  <Td>{d.specialization}</Td>
                  <Td>{d.qualification}</Td>
                  <Td className="whitespace-nowrap">{d.experience} yr{d.experience === 1 ? '' : 's'}</Td>
                  <Td className="whitespace-nowrap">{formatMoney(d.consultationFee)}</Td>
                  <Td><StatusBadge status={d.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}/></Td>
                  <Td><StatusBadge status={d.isActive ? 'ACTIVE' : 'INACTIVE'}/></Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => { setEditing(d); setEditForm(formFromDoctor(d)); }}>
                        Edit
                      </button>
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" disabled={busy} onClick={() => void toggleAvailability(d)}>
                        {d.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                      </button>
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setHistoryDoctor(d)}>
                        History
                      </button>
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setToggling(d)}>
                        {d.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </Td>
                </tr>))}
            </tbody>
          </TableWrap>
          <Pagination page={page} pageCount={pageCount} onPage={setPage}/>
        </>)}

      <Modal open={addOpen} title="Add Doctor" onClose={() => setAddOpen(false)}>
        <form onSubmit={submitAdd} className="grid gap-4">
          {renderFormFields(addForm, setAddForm, 'doctor-add', isDemoMode)}
          {!isDemoMode && (<p className="rounded-xl border border-line bg-table-head px-4 py-3 text-sm text-body/85">
              Connected mode: this creates the doctor profile. Ask the doctor to register an
              account with the same email address — their account will link to this profile
              automatically.
            </p>)}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => setAddOpen(false)} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Adding…' : 'Add Doctor'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={editing !== null} title={editing ? `Edit Doctor: ${editing.fullName}` : 'Edit Doctor'} onClose={() => setEditing(null)}>
        {editing && (<form onSubmit={submitEdit} className="grid gap-4">
            {renderFormFields(editForm, setEditForm, 'doctor-edit', false)}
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

      <Modal open={historyDoctor !== null} title={historyDoctor ? `Appointment History: ${historyDoctor.fullName}` : 'Appointment History'} onClose={() => setHistoryDoctor(null)}>
        {historyDoctor && (history.loading ? (<Loading label="Loading appointment history…"/>) : history.error ? (<ErrorBanner message={history.error}/>) : !history.data || history.data.length === 0 ? (<p className="text-sm text-body/75">This doctor has no appointments yet.</p>) : (<ul className="divide-y divide-line rounded-xl border border-line">
              {history.data.map((a) => (<li key={a.appointmentId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-heading">{a.patientName}</p>
                    <p className="text-body/75">
                      {formatDate(a.date)} at {formatTime(a.time)} — {a.reason}
                    </p>
                  </div>
                  <StatusBadge status={a.status}/>
                </li>))}
            </ul>))}
      </Modal>

      <ConfirmDialog open={toggling !== null} title={toggling?.isActive ? 'Deactivate doctor?' : 'Activate doctor?'} message={toggling
            ? toggling.isActive
                ? `${toggling.fullName} will be hidden from patients and unable to use their account until reactivated. Existing appointments and records are kept.`
                : `${toggling.fullName} will become active and visible to patients again.`
            : ''} confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'} danger={toggling?.isActive ?? false} busy={busy} onConfirm={() => void toggleActive()} onCancel={() => setToggling(null)}/>
    </div>);
}
