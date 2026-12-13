import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Droplets,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { roleHomePath } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { Logo } from '../../components/ui';

const FEATURES = [
  {
    icon: CalendarCheck,
    title: 'Appointment Booking',
    text: 'Find a doctor by specialization, choose a date and time slot, and book in a few simple steps. Track whether your appointment is pending, confirmed, completed, or cancelled.',
  },
  {
    icon: ClipboardList,
    title: 'Medical Records',
    text: 'After a visit, your doctor can add a diagnosis, prescription, and notes. Your records stay organised in one place so you can review them whenever you need.',
  },
  {
    icon: Droplets,
    title: 'Blood Donor Directory',
    text: 'Search registered blood donors by blood group and city, and register yourself as a donor so people nearby can find help when it matters most.',
  },
  {
    icon: LayoutDashboard,
    title: 'Personal Dashboards',
    text: 'Patients, doctors, and administrators each get a dashboard built for their role — appointments, records, payments, and system information at a glance.',
  },
];

const PATIENT_BENEFITS = [
  'Book appointments with doctors by specialization, date, and time slot.',
  'See the status of every appointment and cancel one if your plans change.',
  'View your medical records, prescriptions, and visit notes in one place.',
  'Check your payment history for each appointment.',
  'Search the blood donor directory, or register as a donor yourself.',
];

const DOCTOR_BENEFITS = [
  'See your upcoming appointments and confirm, reject, or complete them.',
  'Add medical records with diagnosis, prescription, and notes after a visit.',
  'Keep your specialization, qualification, experience, and consultation fee up to date.',
  'Review the patients who have booked appointments with you.',
  'Control your availability so patients only book when you are accepting visits.',
];

const BOOKING_STEPS = [
  {
    icon: Search,
    title: 'Find a doctor',
    text: 'Browse doctors and filter by specialization to find the right person for your concern.',
  },
  {
    icon: CalendarCheck,
    title: 'Pick a date and slot',
    text: 'Choose an appointment date and one of the available time slots, and briefly describe the reason for your visit.',
  },
  {
    icon: Clock,
    title: 'Wait for confirmation',
    text: 'Your request starts as pending. The doctor confirms it, and the status updates on your dashboard.',
  },
  {
    icon: FileText,
    title: 'Visit and get your record',
    text: 'After the visit, the doctor marks the appointment completed and adds your medical record for future reference.',
  },
];

export default function Landing() {
  const { profile } = useAuth();
  const { data: settings } = useAsync(() => dataService.getSettings(), []);

  const getStartedTo = profile ? roleHomePath(profile.role) : '/register';
  const getStartedLabel = profile ? 'Go to Your Dashboard' : 'Get Started';

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-2" aria-labelledby="hero-heading">
        <div>
          <p className="text-sm font-bold tracking-wide text-primary uppercase">
            Connecting Patients, Doctors &amp; Better Healthcare.
          </p>
          <h1 id="hero-heading" className="mt-3 text-4xl font-bold text-heading sm:text-5xl">
            Your Health, Connected.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-body/90 sm:text-lg">
            Manage appointments, connect with doctors and access your healthcare information
            through one simple and secure platform.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={getStartedTo} className="btn-primary inline-flex items-center gap-2">
              {getStartedLabel}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            {!profile && (
              <Link to="/login" className="btn-outline inline-flex items-center gap-2">
                Login
              </Link>
            )}
            <button
              type="button"
              className="btn-outline inline-flex items-center gap-2"
              onClick={() =>
                document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Explore Services
            </button>
          </div>
          <ul className="mt-7 space-y-2 text-sm text-body/85">
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              Role-based access for patients, doctors, and administrators.
            </li>
            <li className="flex items-start gap-2">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              Clear appointment statuses — no guessing about your booking.
            </li>
          </ul>
        </div>

        <div className="card p-6 sm:p-8" aria-hidden="true">
          <div className="flex justify-center">
            <Logo className="h-24 sm:h-28" />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-table-head p-4 text-center">
              <CalendarCheck className="mx-auto h-8 w-8 text-primary" />
              <p className="mt-2 text-sm font-semibold text-heading">Appointments</p>
              <p className="text-xs text-body/75">Book a time slot</p>
            </div>
            <div className="rounded-xl bg-table-head p-4 text-center">
              <Stethoscope className="mx-auto h-8 w-8 text-primary" />
              <p className="mt-2 text-sm font-semibold text-heading">Doctors</p>
              <p className="text-xs text-body/75">By specialization</p>
            </div>
            <div className="rounded-xl bg-table-head p-4 text-center">
              <ClipboardList className="mx-auto h-8 w-8 text-primary" />
              <p className="mt-2 text-sm font-semibold text-heading">Records</p>
              <p className="text-xs text-body/75">Diagnosis &amp; prescription</p>
            </div>
            <div className="rounded-xl bg-table-head p-4 text-center">
              <HeartPulse className="mx-auto h-8 w-8 text-primary" />
              <p className="mt-2 text-sm font-semibold text-heading">Blood Donors</p>
              <p className="text-xs text-body/75">By group &amp; city</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="services" className="mt-16 scroll-mt-24" aria-labelledby="services-heading">
        <h2 id="services-heading" className="text-2xl font-bold text-heading sm:text-3xl">
          What MediConnect Offers
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body/85 sm:text-base">
          Everything a small clinic or community healthcare service needs to connect patients with
          doctors — without paperwork or phone tag.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="card p-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-table-head text-primary">
                <feature.icon className="h-6 w-6" aria-hidden />
              </div>
              <h3 className="mt-4 text-base font-bold text-heading">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-body/85">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section className="mt-16 grid gap-4 lg:grid-cols-2" aria-label="Benefits for patients and doctors">
        <article className="card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
              <Users className="h-6 w-6" aria-hidden />
            </div>
            <h2 className="text-xl font-bold text-heading">For Patients</h2>
          </div>
          <ul className="mt-5 space-y-3 text-sm leading-relaxed text-body/90">
            {PATIENT_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <Link to={getStartedTo} className="btn-primary mt-6 inline-flex items-center gap-2">
            {profile ? 'Open Your Dashboard' : 'Create a Patient Account'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </article>

        <article className="card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
              <Stethoscope className="h-6 w-6" aria-hidden />
            </div>
            <h2 className="text-xl font-bold text-heading">For Doctors</h2>
          </div>
          <ul className="mt-5 space-y-3 text-sm leading-relaxed text-body/90">
            {DOCTOR_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <Link to={getStartedTo} className="btn-outline mt-6 inline-flex items-center gap-2">
            {profile ? 'Open Your Dashboard' : 'Register as a Doctor'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </article>
      </section>

      {/* How booking works */}
      <section className="mt-16" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-2xl font-bold text-heading sm:text-3xl">
          How Booking Works
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body/85 sm:text-base">
          Four simple steps from finding a doctor to receiving your medical record.
        </p>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BOOKING_STEPS.map((step, index) => (
            <li key={step.title} className="card p-5">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
                  <step.icon className="h-6 w-6" aria-hidden />
                </div>
                <span className="text-2xl font-bold text-primary/40" aria-hidden>
                  {index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-heading">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-body/85">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Medical records + blood donors */}
      <section className="mt-16 grid gap-4 lg:grid-cols-2">
        <article className="card p-6 sm:p-8" aria-labelledby="records-heading">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
              <ClipboardList className="h-6 w-6" aria-hidden />
            </div>
            <h2 id="records-heading" className="text-xl font-bold text-heading">
              Your Medical Records, Organised
            </h2>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-body/90">
            When a doctor completes your visit, they can record the diagnosis, prescription, and
            any notes from the consultation. You can open your records from your dashboard at any
            time — useful for follow-up visits, remembering a prescription, or sharing your
            history with another doctor.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-body/90">
            Records are linked to you and the treating doctor, and access is limited by role, so
            your health information is not visible to other patients.
          </p>
          <Link to={getStartedTo} className="btn-outline mt-6 inline-flex items-center gap-2">
            {profile ? 'View Your Dashboard' : 'Get Started to View Records'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </article>

        <article className="card p-6 sm:p-8" aria-labelledby="donors-heading">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
              <Droplets className="h-6 w-6" aria-hidden />
            </div>
            <h2 id="donors-heading" className="text-xl font-bold text-heading">
              Find a Blood Donor — or Become One
            </h2>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-body/90">
            In an emergency, finding a matching blood group nearby can save valuable time. The
            MediConnect donor directory lets you search by blood group and city and see who is
            currently available.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-body/90">
            Donors choose whether their phone number is shown in the directory, so contact
            details are only shared with consent.
          </p>
          <Link to={getStartedTo} className="btn-primary mt-6 inline-flex items-center gap-2">
            {profile ? 'Open the Donor Directory' : 'Join as a Blood Donor'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </article>
      </section>

      {/* Contact */}
      <section className="mt-16" aria-labelledby="contact-heading">
        <div className="card p-6 sm:p-8">
          <h2 id="contact-heading" className="text-2xl font-bold text-heading">
            Talk to Us
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body/85 sm:text-base">
            Questions about MediConnect, your account, or an appointment? Reach the team using the
            details below, or send a message through the contact page.
          </p>
          {settings ? (
            <ul className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-semibold text-heading">Email</span>
                  <a href={`mailto:${settings.contactEmail}`} className="text-primary hover:underline">
                    {settings.contactEmail}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-semibold text-heading">Phone</span>
                  <a href={`tel:${settings.contactPhone}`} className="text-primary hover:underline">
                    {settings.contactPhone}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-semibold text-heading">Address</span>
                  <span className="text-body/90">{settings.address}</span>
                </span>
              </li>
            </ul>
          ) : (
            <p className="mt-6 text-sm text-body/80">
              Contact details are available on the contact page.
            </p>
          )}
          <Link to="/contact" className="btn-primary mt-7 inline-flex items-center gap-2">
            Contact Us
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mt-16 rounded-2xl bg-primary px-6 py-10 text-center text-white sm:px-10" aria-labelledby="cta-heading">
        <HeartPulse className="mx-auto h-10 w-10" aria-hidden />
        <h2 id="cta-heading" className="mt-4 text-2xl font-bold sm:text-3xl">
          Ready to Connect Your Healthcare?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
          Create your account as a patient or doctor and manage appointments, records, and blood
          donor information from one simple dashboard.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to={getStartedTo}
            className="inline-flex items-center gap-2 rounded-[0.625rem] bg-white px-5 py-2.5 font-semibold text-heading transition hover:bg-table-head"
          >
            {getStartedLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          {!profile && (
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-[0.625rem] border border-white/70 px-5 py-2.5 font-semibold text-white transition hover:bg-white/10"
            >
              Login
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
