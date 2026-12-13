import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { formatDate } from '../../lib/domain';
import { EmptyState, ErrorBanner, Field, Loading, PageTitle, SearchInput } from '../../components/ui';

export default function PatientRecords() {
  const { profile } = useAuth();
  const patientId = profile?.id ?? '';
  const [search, setSearch] = useState('');

  const { data, loading, error, reload } = useAsync(
    () => dataService.listRecords({ patientId }),
    [patientId],
  );

  if (!profile) return <Loading label="Loading your medical records…" />;

  const query = search.trim().toLowerCase();
  const records = [...(data ?? [])]
    .sort((a, b) => b.recordDate.localeCompare(a.recordDate))
    .filter(
      (r) =>
        !query ||
        r.diagnosis.toLowerCase().includes(query) ||
        r.doctorName.toLowerCase().includes(query),
    );

  return (
    <div>
      <PageTitle
        title="Medical Records"
        subtitle="Diagnoses, prescriptions and notes from your doctor visits."
      />

      <div className="card mb-5 p-4">
        <Field label="Search records" htmlFor="records-search">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by diagnosis or doctor"
            label="Search medical records"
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
        <Loading label="Loading your medical records…" />
      ) : records.length === 0 ? (
        <EmptyState
          title={query ? 'No records match your search' : 'No medical records yet'}
          message={
            query
              ? 'Try a different diagnosis or doctor name.'
              : 'Your medical records will appear here after a doctor adds them following your visit.'
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {records.map((r) => (
            <article key={r.recordId} className="card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-bold text-heading">{r.diagnosis}</h2>
                <p className="text-sm font-medium text-muted">{formatDate(r.recordDate)}</p>
              </div>
              <p className="mt-1 text-sm text-body/80">Doctor: {r.doctorName}</p>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="font-semibold text-heading-2">Prescription</dt>
                  <dd className="whitespace-pre-wrap text-body">{r.prescription || '—'}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Notes</dt>
                  <dd className="whitespace-pre-wrap text-body">{r.notes || '—'}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
