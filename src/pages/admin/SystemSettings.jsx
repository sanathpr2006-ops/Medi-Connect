import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { formatDate, formatTime, isValidEmail } from '../../lib/domain';
import {
  EmptyState,
  ErrorBanner,
  Field,
  Loading,
  Logo,
  PageTitle,
  TableWrap,
  Td,
  Th,
} from '../../components/ui';

/**
 * System settings: app identity, contact details, appointment slot times,
 * account summary and contact-form messages.
 */
export default function SystemSettings() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(async () => {
    const [settings, profiles, messages] = await Promise.all([
      dataService.getSettings(),
      dataService.listProfiles(),
      dataService.listContactMessages(),
    ]);
    return { settings, profiles, messages };
  });

  const [form, setForm] = useState(null);
  const [newSlot, setNewSlot] = useState('');
  const [busy, setBusy] = useState(false);

  // Seed the editable form once settings load (and after a reload).
  useEffect(() => {
    if (data?.settings) {
      setForm({
        appName: data.settings.appName,
        contactEmail: data.settings.contactEmail,
        contactPhone: data.settings.contactPhone,
        address: data.settings.address,
        slotTimes: [...data.settings.slotTimes].sort(),
      });
    }
  }, [data]);

  function addSlot() {
    if (!form || !newSlot) {
      toast.error('Please pick a time to add.');
      return;
    }
    if (form.slotTimes.includes(newSlot)) {
      toast.error(`${formatTime(newSlot)} is already a slot.`);
      return;
    }
    setForm({ ...form, slotTimes: [...form.slotTimes, newSlot].sort() });
    setNewSlot('');
  }

  function removeSlot(slot) {
    if (!form) return;
    setForm({ ...form, slotTimes: form.slotTimes.filter((s) => s !== slot) });
  }

  async function save(e) {
    e.preventDefault();
    if (!form) return;
    if (!form.appName.trim()) {
      toast.error('App name cannot be empty.');
      return;
    }
    if (form.contactEmail.trim() && !isValidEmail(form.contactEmail)) {
      toast.error('Please enter a valid contact email.');
      return;
    }
    if (form.slotTimes.length === 0) {
      toast.error('Add at least one appointment slot time.');
      return;
    }
    setBusy(true);
    try {
      await dataService.updateSettings({
        appName: form.appName.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        address: form.address.trim(),
        slotTimes: [...form.slotTimes].sort(),
      });
      toast.success('System settings saved.');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !form) return <Loading label="Loading system settings…" />;
  if (error || !data) return <ErrorBanner message={error ?? 'Could not load settings.'} />;

  const counts = {
    PATIENT: data.profiles.filter((p) => p.role === 'PATIENT').length,
    DOCTOR: data.profiles.filter((p) => p.role === 'DOCTOR').length,
    ADMIN: data.profiles.filter((p) => p.role === 'ADMIN').length,
  };

  return (
    <div>
      <PageTitle
        title="System Settings"
        subtitle="App identity, contact details, appointment slots and account overview."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <h2 className="mb-3 font-semibold text-heading">Logo</h2>
          <Logo className="h-16" />
          <p className="mt-3 text-sm text-body/75">
            The logo is served from <code className="font-mono text-xs">public/mediconnect-logo.jpg</code>.
            To change it, replace that file in the project and redeploy.
          </p>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-heading">Account Management Summary</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line px-4 py-3">
              <p className="text-sm text-body/75">Patients</p>
              <p className="text-2xl font-bold text-heading">{counts.PATIENT}</p>
              <Link to="/admin/patients" className="text-sm font-medium text-primary hover:underline">
                Manage patients
              </Link>
            </div>
            <div className="rounded-xl border border-line px-4 py-3">
              <p className="text-sm text-body/75">Doctor accounts</p>
              <p className="text-2xl font-bold text-heading">{counts.DOCTOR}</p>
              <Link to="/admin/doctors" className="text-sm font-medium text-primary hover:underline">
                Manage doctors
              </Link>
            </div>
            <div className="rounded-xl border border-line px-4 py-3">
              <p className="text-sm text-body/75">Admins</p>
              <p className="text-2xl font-bold text-heading">{counts.ADMIN}</p>
              <p className="text-sm text-body/65">Admin accounts are managed in the backend.</p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="card mt-6 p-5">
        <h2 className="mb-4 font-semibold text-heading">App &amp; Contact Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="App name" htmlFor="settings-app-name">
            <input
              id="settings-app-name"
              className="input"
              value={form.appName}
              onChange={(e) => setForm({ ...form, appName: e.target.value })}
              required
            />
          </Field>
          <Field label="Contact email" htmlFor="settings-contact-email">
            <input
              id="settings-contact-email"
              className="input"
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            />
          </Field>
          <Field label="Contact phone" htmlFor="settings-contact-phone">
            <input
              id="settings-contact-phone"
              className="input"
              type="tel"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            />
          </Field>
          <Field label="Address" htmlFor="settings-address">
            <input
              id="settings-address"
              className="input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Field>
        </div>

        <h2 className="mt-8 mb-1 font-semibold text-heading">Appointment Slot Configuration</h2>
        <p className="mb-3 text-sm text-body/75">
          These are the daily time slots patients can book. Changes apply to new bookings after saving.
        </p>
        {form.slotTimes.length === 0 ? (
          <p className="mb-3 text-sm text-red-700">No slots configured — add at least one slot before saving.</p>
        ) : (
          <ul className="mb-4 flex flex-wrap gap-2">
            {form.slotTimes.map((slot) => (
              <li
                key={slot}
                className="flex items-center gap-2 rounded-full border border-line bg-table-head py-1 pr-1.5 pl-3 text-sm font-medium text-heading"
              >
                {formatTime(slot)}
                <button
                  type="button"
                  aria-label={`Remove ${formatTime(slot)} slot`}
                  className="rounded-full p-1 text-body/70 hover:bg-white hover:text-red-700"
                  onClick={() => removeSlot(slot)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <Field label="New slot time" htmlFor="settings-new-slot">
              <input
                id="settings-new-slot"
                className="input"
                type="time"
                value={newSlot}
                onChange={(e) => setNewSlot(e.target.value)}
              />
            </Field>
          </div>
          <button type="button" className="btn-outline flex items-center gap-1.5" onClick={addSlot}>
            <Plus className="h-4 w-4" aria-hidden /> Add Slot
          </button>
        </div>

        <div className="mt-6 flex justify-end">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>

      <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Contact Messages</h2>
      {data.messages.length === 0 ? (
        <EmptyState
          title="No contact messages"
          message="Messages sent through the contact form will appear here."
        />
      ) : (
        <TableWrap>
          <thead>
            <tr><Th>Date</Th><Th>Name</Th><Th>Email</Th><Th>Subject</Th><Th>Message</Th></tr>
          </thead>
          <tbody>
            {data.messages.map((m) => (
              <tr key={m.id}>
                <Td className="whitespace-nowrap">{formatDate(m.createdAt.slice(0, 10))}</Td>
                <Td className="font-medium text-heading">{m.name}</Td>
                <Td>{m.email}</Td>
                <Td>{m.subject}</Td>
                <Td className="whitespace-pre-wrap">{m.message}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
