import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { BLOOD_GROUPS } from '../../lib/types';
import { rankDonors } from '../../services/coreEngine';
import {
  EmptyState,
  ErrorBanner,
  Field,
  Loading,
  PageTitle,
  SearchInput,
  StatusBadge,
} from '../../components/ui';

export default function DonorDirectory() {
  const { profile } = useAuth();
  const [bloodGroup, setBloodGroup] = useState('ALL');
  const [city, setCity] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  const { data, loading, error, reload } = useAsync(async () => {
    // When a needed blood group is chosen, fetch every donor and let the
    // Rust core engine rank everyone who can donate to that group
    // (exact group first, then compatible groups). Otherwise list all.
    const donors = await dataService.listDonors({
      bloodGroup: 'ALL',
      city: city.trim() || undefined,
      availableOnly,
    });
    if (bloodGroup === 'ALL') return donors;
    const { ranked } = await rankDonors({ neededGroup: bloodGroup, city, donors });
    const byId = new Map(donors.map((d) => [d.donorId, d]));
    return ranked
      .map((r) => ({ ...byId.get(r.donorId), matchType: r.matchType, sameCity: r.sameCity }))
      .filter((d) => d.donorId);
  }, [bloodGroup, city, availableOnly]);

  if (!profile) return <Loading label="Loading blood donors…" />;

  const donors = data ?? [];
  const hasFilters = bloodGroup !== 'ALL' || city.trim() !== '' || availableOnly;

  return (
    <div>
      <PageTitle
        title="Blood Donor Directory"
        subtitle="Find registered blood donors near you."
        actions={
          <Link to="/patient/donor-register" className="btn-primary inline-flex items-center gap-2">
            <Droplets className="h-4 w-4" aria-hidden /> Register as a donor
          </Link>
        }
      />

      <p className="mb-5 rounded-xl border border-line bg-table-head/60 px-4 py-3 text-sm text-body">
        A donor&apos;s phone number is shown only when the donor has consented to share it in the
        directory. If it is hidden, please contact the clinic for help reaching a donor.
      </p>

      <div className="card mb-5 grid items-end gap-4 p-4 sm:grid-cols-3">
        <Field label="Blood group needed" htmlFor="donor-group-filter">
          <select
            id="donor-group-filter"
            className="input"
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
          >
            <option value="ALL">All blood groups</option>
            {BLOOD_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </Field>
        <Field label="City" htmlFor="donor-city-filter">
          <SearchInput
            value={city}
            onChange={setCity}
            placeholder="Search by city"
            label="Search donors by city"
          />
        </Field>
        <label htmlFor="donor-available-filter" className="flex items-center gap-2 pb-2 text-sm text-body">
          <input
            id="donor-available-filter"
            type="checkbox"
            className="h-4 w-4"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
          />
          <span className="font-semibold text-heading-2">Available donors only</span>
        </label>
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
        <Loading label="Loading blood donors…" />
      ) : donors.length === 0 ? (
        <div>
          <EmptyState
            title={hasFilters ? 'No donors match your filters' : 'No blood donors registered yet'}
            message={
              hasFilters
                ? 'Try a different blood group or city, or include unavailable donors.'
                : 'Be the first to help — register as a blood donor so patients can find you.'
            }
          />
          <div className="mt-3 text-center">
            <Link to="/patient/donor-register" className="btn-primary inline-flex items-center gap-2">
              <Droplets className="h-4 w-4" aria-hidden /> Register as a donor
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {donors.map((donor) => (
            <article key={donor.donorId} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-heading">{donor.donorName}</h2>
                <span className="inline-block shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-900">
                  {donor.bloodGroup}
                </span>
              </div>
              {donor.matchType && (
                <p className="mt-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      donor.matchType === 'exact'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-sky-100 text-sky-900'
                    }`}
                  >
                    {donor.matchType === 'exact'
                      ? `Exact match for ${bloodGroup}`
                      : `Can donate to ${bloodGroup}`}
                    {donor.sameCity ? ' · Same city' : ''}
                  </span>
                </p>
              )}
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-heading-2">City</dt>
                  <dd className="text-body">{donor.city}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-heading-2">Availability</dt>
                  <dd>
                    <StatusBadge status={donor.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Phone</dt>
                  <dd className="mt-0.5 text-body">
                    {donor.phone ? (
                      <a
                        href={`tel:${donor.phone}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                      >
                        <Phone className="h-4 w-4" aria-hidden /> {donor.phone}
                      </a>
                    ) : (
                      'Hidden — donor has not consented to share'
                    )}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
