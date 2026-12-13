import { useMemo, useState } from 'react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { useToast, errorMessage } from '../../context/ToastContext';
import { BLOOD_GROUPS } from '../../lib/types';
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

/**
 * Admin donor management. Admins see full phone numbers (listDonorsAdmin);
 * the public directory only shows a phone with the donor's consent.
 */
export default function DonorManagement() {
  const toast = useToast();
  const { data: donors, loading, error, reload } = useAsync(() =>
    dataService.listDonorsAdmin(),
  );

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const all = donors ?? [];
    const q = search.trim().toLowerCase();
    return all.filter((d) => {
      if (groupFilter !== 'ALL' && d.bloodGroup !== groupFilter) return false;
      if (!q) return true;
      return [d.donorName, d.city, d.phone ?? ''].join(' ').toLowerCase().includes(q);
    });
  }, [donors, search, groupFilter]);

  const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);

  function openEdit(donor) {
    setEditing(donor);
    setForm({
      donorName: donor.donorName,
      bloodGroup: donor.bloodGroup,
      phone: donor.phone ?? '',
      city: donor.city,
      isAvailable: donor.isAvailable,
      contactConsent: donor.contactConsent,
    });
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editing || !form) return;
    if (!form.donorName.trim()) {
      toast.error('Please enter the donor name.');
      return;
    }
    if (!form.city.trim()) {
      toast.error('Please enter the donor city.');
      return;
    }
    setBusy(true);
    try {
      await dataService.saveDonor(
        null,
        {
          donorName: form.donorName.trim(),
          bloodGroup: form.bloodGroup,
          phone: form.phone.trim(),
          city: form.city.trim(),
          isAvailable: form.isAvailable,
          contactConsent: form.contactConsent,
        },
        editing.donorId,
      );
      toast.success(`Updated donor ${form.donorName.trim()}.`);
      setEditing(null);
      setForm(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleAvailability(donor) {
    setBusy(true);
    try {
      await dataService.saveDonor(
        null,
        {
          donorName: donor.donorName,
          bloodGroup: donor.bloodGroup,
          phone: donor.phone ?? '',
          city: donor.city,
          isAvailable: !donor.isAvailable,
          contactConsent: donor.contactConsent,
        },
        donor.donorId,
      );
      toast.success(
        donor.isAvailable
          ? `${donor.donorName} is now marked unavailable.`
          : `${donor.donorName} is now marked available.`,
      );
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeDonor() {
    if (!removing) return;
    setBusy(true);
    try {
      await dataService.deleteDonor(removing.donorId);
      toast.success(`Removed donor ${removing.donorName}.`);
      setRemoving(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading label="Loading donors…" />;

  return (
    <div>
      <PageTitle
        title="Donor Management"
        subtitle="Manage the blood donor directory. As admin you can see full phone numbers; the public directory only shows a phone when the donor consented."
      />
      {error && <ErrorBanner message={error} />}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <SearchInput
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Search by name, city or phone…"
            label="Search donors"
          />
        </div>
        <div className="w-44">
          <Field label="Blood group" htmlFor="donor-group-filter">
            <select
              id="donor-group-filter"
              className="input"
              value={groupFilter}
              onChange={(e) => { setGroupFilter(e.target.value); setPage(1); }}
            >
              <option value="ALL">All groups</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No donors found"
          message="No donors match the current search and blood group filter."
        />
      ) : (
        <>
          <TableWrap>
            <thead>
              <tr>
                <Th>Name</Th><Th>Blood Group</Th><Th>Phone</Th><Th>City</Th>
                <Th>Availability</Th><Th>Contact Consent</Th><Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((d) => (
                <tr key={d.donorId}>
                  <Td className="font-medium text-heading">{d.donorName}</Td>
                  <Td>
                    <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-900">
                      {d.bloodGroup}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">{d.phone || '—'}</Td>
                  <Td>{d.city}</Td>
                  <Td><StatusBadge status={d.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} /></Td>
                  <Td>{d.contactConsent ? 'Yes — phone public' : 'No — phone hidden'}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => openEdit(d)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-outline px-2.5 py-1 text-xs whitespace-nowrap"
                        disabled={busy}
                        onClick={() => void toggleAvailability(d)}
                      >
                        {d.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                      </button>
                      <button type="button" className="btn-outline px-2.5 py-1 text-xs" onClick={() => setRemoving(d)}>
                        Remove
                      </button>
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
        open={editing !== null}
        title={editing ? `Edit Donor: ${editing.donorName}` : 'Edit Donor'}
        onClose={() => { setEditing(null); setForm(null); }}
      >
        {editing && form && (
          <form onSubmit={saveEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Donor name" htmlFor="donor-edit-name">
              <input
                id="donor-edit-name"
                className="input"
                value={form.donorName}
                onChange={(e) => setForm({ ...form, donorName: e.target.value })}
                required
              />
            </Field>
            <Field label="Blood group" htmlFor="donor-edit-group">
              <select
                id="donor-edit-group"
                className="input"
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </Field>
            <Field label="Phone" htmlFor="donor-edit-phone">
              <input
                id="donor-edit-phone"
                className="input"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="City" htmlFor="donor-edit-city">
              <input
                id="donor-edit-city"
                className="input"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                required
              />
            </Field>
            <Field label="Availability" htmlFor="donor-edit-availability">
              <select
                id="donor-edit-availability"
                className="input"
                value={form.isAvailable ? 'available' : 'unavailable'}
                onChange={(e) => setForm({ ...form, isAvailable: e.target.value === 'available' })}
              >
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </Field>
            <div className="flex items-end pb-1">
              <label htmlFor="donor-edit-consent" className="flex items-center gap-2 text-sm text-body">
                <input
                  id="donor-edit-consent"
                  type="checkbox"
                  className="h-4 w-4"
                  checked={form.contactConsent}
                  onChange={(e) => setForm({ ...form, contactConsent: e.target.checked })}
                />
                Consents to showing phone in the public directory
              </label>
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                className="btn-outline"
                onClick={() => { setEditing(null); setForm(null); }}
                disabled={busy}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={removing !== null}
        title="Remove donor?"
        message={
          removing
            ? `${removing.donorName} (${removing.bloodGroup}, ${removing.city}) will be removed from the donor directory. This cannot be undone.`
            : ''
        }
        confirmLabel="Remove Donor"
        danger
        busy={busy}
        onConfirm={() => void removeDonor()}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
