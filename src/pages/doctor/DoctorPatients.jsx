import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatTime } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import {
  EmptyState,
  ErrorBanner,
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

export default function DoctorPatients() {
  const { profile } = useAuth();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const doctorState = useAsync(
    () => (profile ? dataService.getDoctorByUserId(profile.id) : Promise.resolve(null)),
    [profile?.id],
  );
  const doctor = doctorState.data;
  const doctorId = doctor?.doctorId;

  const patients = useAsync(
    () =>
      doctorId ? dataService.patientsForDoctor(doctorId) : Promise.resolve([]),
    [doctorId],
  );

  const selectedId = selected?.profile.id;
  const detail = useAsync(
    async () => {
      if (!doctorId || !selectedId) return null;
      const [appointments, records] = await Promise.all([
        dataService.listAppointments({ doctorId, patientId: selectedId }),
        dataService.listRecords({ patientId: selectedId }),
      ]);
      return {
        appointments,
        ownRecords: records.filter((r) => r.doctorId === doctorId),
        otherRecordCount: records.filter((r) => r.doctorId !== doctorId).length,
      };
    },
    [doctorId, selectedId],
  );

  const all = patients.data ?? [];
  const query = search.trim().toLowerCase();
  const filtered = query
    ? all.filter((row) =>
        `${row.profile.fullName} ${row.profile.email} ${row.profile.phone}`
          .toLowerCase()
          .includes(query),
      )
    : all;

  const { page, setPage, pageCount, pageItems } = usePagination(filtered, 10);

  useEffect(() => {
    setPage(1);
  }, [search, setPage]);

  return (
    <div>
      <PageTitle
        title="My Patients"
        subtitle="Patients who have booked an appointment with you, with their history and your records for them."
      />

      {doctorState.loading ? (
        <Loading label="Loading your patients…" />
      ) : doctorState.error ? (
        <ErrorBanner message={doctorState.error} />
      ) : !doctor ? (
        <EmptyState
          title="Your doctor profile is not linked yet"
          message={`This account (${profile?.email ?? 'your sign-in email'}) is not linked to a doctor record in the MediConnect directory, so no patients can be shown. Ask an administrator to create or link your doctor record to this email address.`}
        />
      ) : (
        <>
          <div className="card mb-4 p-4">
            <div className="max-w-md">
              <span className="mb-1 block text-sm font-semibold text-heading-2">
                Search patients
              </span>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by patient name"
                label="Search patients by name"
              />
            </div>
          </div>

          {patients.error && <ErrorBanner message={patients.error} />}

          {patients.loading && !patients.data ? (
            <Loading label="Loading patients…" />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={all.length === 0 ? 'No patients yet' : 'No patients match your search'}
              message={
                all.length === 0
                  ? 'No patient has booked an appointment with you yet. Patients appear here once they book with you.'
                  : `No patient name matches “${search.trim()}”. Try a different spelling or clear the search.`
              }
            />
          ) : (
            <>
              <p className="mb-2 text-sm text-body/75">
                Showing {pageItems.length} of {filtered.length}{' '}
                {filtered.length === 1 ? 'patient' : 'patients'}.
              </p>
              <TableWrap>
                <thead>
                  <tr>
                    <Th>Patient</Th>
                    <Th>Phone</Th>
                    <Th>Appointments</Th>
                    <Th>Last completed visit</Th>
                    <Th>History</Th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((row) => (
                    <tr key={row.profile.id}>
                      <Td>
                        <span className="font-semibold text-heading-2">
                          {row.profile.fullName}
                        </span>
                        <span className="block text-xs text-muted">{row.profile.email}</span>
                      </Td>
                      <Td className="whitespace-nowrap">{row.profile.phone || '—'}</Td>
                      <Td>{row.appointmentCount}</Td>
                      <Td className="whitespace-nowrap">
                        {row.lastVisit ? formatDate(row.lastVisit) : 'No completed visit yet'}
                      </Td>
                      <Td>
                        <button
                          type="button"
                          className="btn-outline flex items-center gap-1 px-3 py-1 text-sm whitespace-nowrap"
                          onClick={() => setSelected(row)}
                        >
                          <History className="h-4 w-4" aria-hidden /> View history
                        </button>
                      </Td>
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
        open={selected !== null}
        title={selected ? selected.profile.fullName : 'Patient history'}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div>
            <p className="mb-4 text-sm text-body/80">
              {selected.profile.email}
              {selected.profile.phone ? ` · ${selected.profile.phone}` : ''} ·{' '}
              {selected.appointmentCount}{' '}
              {selected.appointmentCount === 1 ? 'appointment' : 'appointments'} with you
              {selected.lastVisit
                ? ` · last completed visit ${formatDate(selected.lastVisit)}`
                : ' · no completed visit yet'}
            </p>

            {detail.loading ? (
              <Loading label="Loading patient history…" />
            ) : detail.error ? (
              <ErrorBanner message={detail.error} />
            ) : detail.data ? (
              <>
                <h3 className="mb-2 font-bold text-heading">Appointments with you</h3>
                {detail.data.appointments.length === 0 ? (
                  <p className="mb-5 text-sm text-body/75">
                    No appointments found for this patient with you.
                  </p>
                ) : (
                  <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
                    {detail.data.appointments.map((a) => (
                      <li
                        key={a.appointmentId}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                      >
                        <span>
                          <span className="font-semibold text-heading-2">
                            {formatDate(a.date)} · {formatTime(a.time)}
                          </span>
                          <span className="block text-body/80">{a.reason}</span>
                        </span>
                        <StatusBadge status={a.status} />
                      </li>
                    ))}
                  </ul>
                )}

                <h3 className="mb-2 font-bold text-heading">Medical records you created</h3>
                {detail.data.ownRecords.length === 0 ? (
                  <p className="text-sm text-body/75">
                    You have not created any medical records for this patient yet. You can add one
                    from the Medical Records page.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {detail.data.ownRecords.map((r) => (
                      <li key={r.recordId} className="rounded-xl border border-line p-4 text-sm">
                        <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
                          {formatDate(r.recordDate)}
                        </p>
                        <p>
                          <span className="font-semibold text-heading-2">Diagnosis: </span>
                          {r.diagnosis}
                        </p>
                        {r.prescription && (
                          <p className="mt-1 whitespace-pre-wrap">
                            <span className="font-semibold text-heading-2">Prescription: </span>
                            {r.prescription}
                          </p>
                        )}
                        {r.notes && (
                          <p className="mt-1 whitespace-pre-wrap">
                            <span className="font-semibold text-heading-2">Notes: </span>
                            {r.notes}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {detail.data.otherRecordCount > 0 && (
                  <p className="mt-3 text-xs text-body/65">
                    This patient also has {detail.data.otherRecordCount}{' '}
                    {detail.data.otherRecordCount === 1 ? 'record' : 'records'} from other
                    doctors, which are not shown here.
                  </p>
                )}
              </>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
}
