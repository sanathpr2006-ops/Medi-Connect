import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  ClipboardList,
  Droplets,
  FileText,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { formatDate, formatTime, isActiveAppointment, patientStats, todayISO } from '../../lib/domain';
import {
  EmptyState,
  ErrorBanner,
  Loading,
  PageTitle,
  StatCard,
  StatusBadge,
  TableWrap,
  Td,
  Th,
} from '../../components/ui';

const QUICK_ACTIONS = [
  { to: '/patient/book', label: 'Book Appointment', icon: CalendarPlus },
  { to: '/patient/appointments', label: 'My Appointments', icon: CalendarCheck2 },
  { to: '/patient/records', label: 'Medical Records', icon: FileText },
  { to: '/patient/donors', label: 'Blood Donors', icon: Droplets },
  { to: '/patient/profile', label: 'My Profile', icon: UserRound },
];

export default function PatientDashboard() {
  const { profile } = useAuth();
  const patientId = profile?.id ?? '';

  const { data, loading, error, reload } = useAsync(async () => {
    const [appointments, records] = await Promise.all([
      dataService.listAppointments({ patientId }),
      dataService.listRecords({ patientId }),
    ]);
    return { appointments, records };
  }, [patientId]);

  if (!profile) return <Loading label="Loading your dashboard…" />;

  const appointments = data?.appointments ?? [];
  const records = data?.records ?? [];
  const stats = patientStats(appointments);
  const today = todayISO();
  const upcoming = appointments
    .filter((a) => isActiveAppointment(a) && a.date >= today)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);
  const recentRecords = [...records]
    .sort((a, b) => b.recordDate.localeCompare(a.recordDate))
    .slice(0, 3);

  return (
    <div>
      <PageTitle
        title={`Welcome, ${profile.fullName}`}
        subtitle="Your appointments, medical records and profile at a glance."
        actions={
          <Link to="/patient/book" className="btn-primary inline-flex items-center gap-2">
            <CalendarPlus className="h-4 w-4" aria-hidden /> Book Appointment
          </Link>
        }
      />

      {error && (
        <>
          <ErrorBanner message={error} />
          <button type="button" className="btn-outline mb-4" onClick={reload}>
            Try again
          </button>
        </>
      )}

      {loading ? (
        <Loading label="Loading your dashboard…" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total appointments" value={stats.total} icon={<ClipboardList className="h-6 w-6" aria-hidden />} />
            <StatCard label="Upcoming" value={stats.upcoming} icon={<CalendarClock className="h-6 w-6" aria-hidden />} />
            <StatCard label="Completed" value={stats.completed} icon={<CalendarCheck2 className="h-6 w-6" aria-hidden />} />
            <StatCard label="Cancelled" value={stats.cancelled} icon={<CalendarX2 className="h-6 w-6" aria-hidden />} />
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2" aria-labelledby="quick-actions-heading">
              <h2 id="quick-actions-heading" className="mb-4 text-lg font-bold text-heading">
                Quick actions
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {QUICK_ACTIONS.map(({ to, label, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    className="flex items-center gap-3 rounded-xl border border-line bg-table-head/50 px-4 py-3 font-semibold text-heading transition hover:bg-table-head"
                  >
                    <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                    {label}
                  </Link>
                ))}
              </div>
            </section>

            <section className="card p-5" aria-labelledby="profile-summary-heading">
              <h2 id="profile-summary-heading" className="mb-4 text-lg font-bold text-heading">
                Profile summary
              </h2>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="font-semibold text-heading-2">Name</dt>
                  <dd className="text-body">{profile.fullName}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Email</dt>
                  <dd className="break-all text-body">{profile.email}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-heading-2">Phone</dt>
                  <dd className="text-body">{profile.phone || 'Not provided'}</dd>
                </div>
              </dl>
              <Link to="/patient/profile" className="btn-outline mt-4 inline-block">
                Edit profile
              </Link>
            </section>
          </div>

          <section className="mb-6" aria-labelledby="upcoming-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="upcoming-heading" className="text-lg font-bold text-heading">
                Upcoming appointments
              </h2>
              <Link to="/patient/appointments" className="text-sm font-semibold text-primary hover:underline">
                View all appointments
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <div>
                <EmptyState
                  title="No upcoming appointments"
                  message="You have no pending or confirmed appointments coming up. Book one with a doctor to get started."
                />
                <div className="mt-3 text-center">
                  <Link to="/patient/book" className="btn-primary inline-flex items-center gap-2">
                    <CalendarPlus className="h-4 w-4" aria-hidden /> Book an appointment
                  </Link>
                </div>
              </div>
            ) : (
              <TableWrap>
                <thead>
                  <tr>
                    <Th>ID</Th>
                    <Th>Doctor</Th>
                    <Th>Specialization</Th>
                    <Th>Date</Th>
                    <Th>Time</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map((a) => (
                    <tr key={a.appointmentId}>
                      <Td className="whitespace-nowrap">#{a.appointmentId.slice(0, 8)}</Td>
                      <Td className="font-semibold text-heading">{a.doctorName}</Td>
                      <Td>{a.specialization}</Td>
                      <Td className="whitespace-nowrap">{formatDate(a.date)}</Td>
                      <Td className="whitespace-nowrap">{formatTime(a.time)}</Td>
                      <Td>
                        <StatusBadge status={a.status} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </section>

          <section aria-labelledby="recent-records-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="recent-records-heading" className="text-lg font-bold text-heading">
                Recent medical records
              </h2>
              <Link to="/patient/records" className="text-sm font-semibold text-primary hover:underline">
                View all records
              </Link>
            </div>
            {recentRecords.length === 0 ? (
              <EmptyState
                title="No medical records yet"
                message="Records added by your doctor after a visit will appear here."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {recentRecords.map((r) => (
                  <article key={r.recordId} className="card p-5">
                    <p className="text-sm font-medium text-muted">{formatDate(r.recordDate)}</p>
                    <p className="mt-1 font-semibold text-heading">{r.doctorName}</p>
                    <p className="mt-2 text-sm text-body">{r.diagnosis}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
