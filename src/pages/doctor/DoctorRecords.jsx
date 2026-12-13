import { useEffect, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, useToast } from '../../context/ToastContext';
import { formatDate, formatTime } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import {
  EmptyState,
  ErrorBanner,
  Field,
  Loading,
  PageTitle,
  Pagination,
  SearchInput,
  TableWrap,
  Td,
  Th,
  usePagination,
} from '../../components/ui';

export default function DoctorRecords() {
  const { profile } = useAuth();
  const toast = useToast();
  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [prescription, setPrescription] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  const doctorState = useAsync(
    () => (profile ? dataService.getDoctorByUserId(profile.id) : Promise.resolve(null)),
    [profile?.id],
  );
  const doctor = doctorState.data;
  const doctorId = doctor?.doctorId;

  const patients = useAsync(
    () => (doctorId ? dataService.patientsForDoctor(doctorId) : Promise.resolve([])),
    [doctorId],
  );

  const patientAppointments = useAsync(
    () =>
      doctorId && patientId
        ? dataService.listAppointments({ doctorId, patientId })
        : Promise.resolve([]),
    [doctorId, patientId],
  );

  const records = useAsync(
    () => (doctorId ? dataService.listRecords({ doctorId }) : Promise.resolve([])),
    [doctorId],
  );

  const patientRows = patients.data ?? [];
  const selectedPatient = patientRows.find((row) => row.profile.id === patientId) ?? null;

  const allRecords = records.data ?? [];
  const query = search.trim().toLowerCase();
  const filteredRecords = query
    ? allRecords.filter((r) =>
        `${r.patientName} ${r.diagnosis} ${r.prescription} ${r.notes}`
          .toLowerCase()
          .includes(query),
      )
    : allRecords;

  const { page, setPage, pageCount, pageItems } = usePagination(filteredRecords, 10);

  useEffect(() => {
    setPage(1);
  }, [search, setPage]);

  function handlePatientChange(nextPatientId) {
    setPatientId(nextPatientId);
    setAppointmentId('');
    setFormError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!doctorId) return;
    if (!patientId) {
      setFormError('Please select a patient.');
      return;
    }
    if (!diagnosis.trim()) {
      setFormError('Please enter a diagnosis.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      await dataService.createRecord({
        patientId,
        doctorId,
        appointmentId: appointmentId || null,
        diagnosis: diagnosis.trim(),
        prescription: prescription.trim(),
        notes: notes.trim(),
      });
      toast.success(
        `Medical record created${selectedPatient ? ` for ${selectedPatient.profile.fullName}` : ''}.`,
      );
      setAppointmentId('');
      setDiagnosis('');
      setPrescription('');
      setNotes('');
      records.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageTitle
        title="Medical Records"
        subtitle="Create a record after a consultation and review the records you have written."
      />

      {doctorState.loading ? (
        <Loading label="Loading medical records…" />
      ) : doctorState.error ? (
        <ErrorBanner message={doctorState.error} />
      ) : !doctor ? (
        <EmptyState
          title="Your doctor profile is not linked yet"
          message={`This account (${profile?.email ?? 'your sign-in email'}) is not linked to a doctor record in the MediConnect directory, so medical records cannot be created or shown. Ask an administrator to create or link your doctor record to this email address.`}
        />
      ) : (
        <>
          <section className="card mb-6 p-5" aria-labelledby="create-record-heading">
            <h2 id="create-record-heading" className="mb-4 text-lg font-bold text-heading">
              Create a medical record
            </h2>

            {patients.error && <ErrorBanner message={patients.error} />}

            {patients.loading && !patients.data ? (
              <Loading label="Loading your patients…" />
            ) : patientRows.length === 0 ? (
              <p className="text-sm text-body/80">
                You have no patients yet, so there is nobody to create a record for. Once a
                patient books an appointment with you, they will appear here and you can record
                their diagnosis and prescription.
              </p>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                {formError && <ErrorBanner message={formError} />}
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Patient" htmlFor="record-patient">
                    <select
                      id="record-patient"
                      className="input"
                      value={patientId}
                      onChange={(e) => handlePatientChange(e.target.value)}
                      required
                    >
                      <option value="">Select a patient</option>
                      {patientRows.map((row) => (
                        <option key={row.profile.id} value={row.profile.id}>
                          {row.profile.fullName} ({row.profile.email})
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Linked appointment (optional)" htmlFor="record-appointment">
                    <select
                      id="record-appointment"
                      className="input"
                      value={appointmentId}
                      onChange={(e) => setAppointmentId(e.target.value)}
                      disabled={!patientId || patientAppointments.loading}
                    >
                      <option value="">
                        {!patientId
                          ? 'Select a patient first'
                          : patientAppointments.loading
                            ? 'Loading appointments…'
                            : 'Not linked to an appointment'}
                      </option>
                      {(patientAppointments.data ?? []).map((a) => (
                        <option key={a.appointmentId} value={a.appointmentId}>
                          {formatDate(a.date)} · {formatTime(a.time)} — {a.reason} (
                          {a.status.charAt(0) + a.status.slice(1).toLowerCase()})
                        </option>
                      ))}
                    </select>
                  </Field>

                  <div className="md:col-span-2">
                    <Field label="Diagnosis" htmlFor="record-diagnosis">
                      <textarea
                        id="record-diagnosis"
                        className="input"
                        rows={2}
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder="e.g. Essential hypertension, controlled"
                        required
                      />
                    </Field>
                  </div>

                  <Field label="Prescription" htmlFor="record-prescription">
                    <textarea
                      id="record-prescription"
                      className="input"
                      rows={3}
                      value={prescription}
                      onChange={(e) => setPrescription(e.target.value)}
                      placeholder="Medicine, dosage and duration"
                    />
                  </Field>

                  <Field label="Notes" htmlFor="record-notes">
                    <textarea
                      id="record-notes"
                      className="input"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Advice, follow-up plan, observations"
                    />
                  </Field>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="submit"
                    className="btn-primary flex items-center gap-1.5"
                    disabled={submitting}
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden />
                    {submitting ? 'Creating…' : 'Create record'}
                  </button>
                </div>
              </form>
            )}
          </section>

          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-bold text-heading">Records you created</h2>
            <div className="w-full max-w-sm">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by patient, diagnosis or notes"
                label="Search medical records"
              />
            </div>
          </div>

          {records.error && <ErrorBanner message={records.error} />}

          {records.loading && !records.data ? (
            <Loading label="Loading records…" />
          ) : filteredRecords.length === 0 ? (
            <EmptyState
              title={allRecords.length === 0 ? 'No records yet' : 'No records match your search'}
              message={
                allRecords.length === 0
                  ? 'You have not created any medical records yet. Use the form above after a consultation to record a diagnosis and prescription.'
                  : `No record matches “${search.trim()}”. Try a different patient name or keyword.`
              }
            />
          ) : (
            <>
              <p className="mb-2 text-sm text-body/75">
                Showing {pageItems.length} of {filteredRecords.length}{' '}
                {filteredRecords.length === 1 ? 'record' : 'records'}.
              </p>
              <TableWrap>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Patient</Th>
                    <Th>Diagnosis</Th>
                    <Th>Prescription</Th>
                    <Th>Notes</Th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((r) => (
                    <tr key={r.recordId}>
                      <Td className="whitespace-nowrap">{formatDate(r.recordDate)}</Td>
                      <Td className="font-semibold text-heading-2">{r.patientName}</Td>
                      <Td className="whitespace-pre-wrap">{r.diagnosis}</Td>
                      <Td className="whitespace-pre-wrap">{r.prescription || '—'}</Td>
                      <Td className="whitespace-pre-wrap">{r.notes || '—'}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <Pagination page={page} pageCount={pageCount} onPage={setPage} />
            </>
          )}
        </>
      )}
    </div>
  );
}
