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
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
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
    title: 'Appointment Management',
    text: 'Book and manage your appointments easily — find a doctor by specialization, choose a date and time slot, and track whether your appointment is pending, confirmed, completed, or cancelled.',
    action: 'Book Appointment',
  },
  {
    icon: ClipboardList,
    title: 'Medical Records',
    text: 'Access your medical history securely anytime. After a visit, your doctor can add a diagnosis, prescription, and notes, organised in one place for you to review whenever you need.',
    action: 'View Records',
  },
  {
    icon: Droplets,
    title: 'Blood Donor Directory',
    text: 'Find or become a blood donor to save lives. Search registered donors by blood group and city, and register yourself so people nearby can find help when it matters most.',
    action: 'Find Donors',
  },
  {
    icon: LayoutDashboard,
    title: 'Personal Dashboards',
    text: 'Patients, doctors, and administrators each get a dashboard built for their role — appointments, records, payments, and system information at a glance.',
    action: 'Open Dashboard',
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

/** Centered glowing cyan section heading, as on the original portal. */
function SectionHeading({ id, children, sub }) {
  return (
    <div className="text-center">
      <h2 id={id} className="glow-text text-3xl font-bold text-portal-cyan sm:text-[42px] sm:leading-tight">
        {children}
      </h2>
      {sub && <p className="mx-auto mt-3 max-w-2xl text-base text-portal-pale-2">{sub}</p>}
    </div>
  );
}

export default function Landing() {
  const { profile } = useAuth();
  const { data: settings } = useAsync(() => dataService.getSettings(), []);

  const getStartedTo = profile ? roleHomePath(profile.role) : '/register';
  const getStartedLabel = profile ? 'Go to Your Dashboard' : 'Get Started';
  const bookTo = profile
    ? profile.role === 'PATIENT'
      ? '/patient/book'
      : roleHomePath(profile.role)
    : '/login';

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
      {/* Hero */}
      <section
        className="relative grid items-center gap-12 overflow-hidden py-14 sm:py-[90px] lg:grid-cols-2"
        aria-labelledby="hero-heading"
      >
        <div>
          <h1 id="hero-heading" className="text-5xl font-extrabold tracking-tight text-white sm:text-[64px] sm:leading-[1.05]">
            Medi<span className="glow-text text-portal-cyan">Connect</span>
          </h1>
          <p className="mt-3 text-2xl font-bold text-white sm:text-[30px]">
            Patient Healthcare System
          </p>
          <p className="glow-text mt-2 text-xl font-semibold text-portal-cyan sm:text-2xl">
            Your Health, Our Priority.
          </p>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-portal-pale">
            Book appointments, manage your medical records and find blood donors — all in one
            place.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to={getStartedTo} className="btn-glow min-h-[50px] min-w-[170px]">
              {getStartedLabel}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
            <button
              type="button"
              className="btn-ghost-cyan min-h-[50px]"
              onClick={() =>
                document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Explore Services
            </button>
            <Link to="/login?as=doctor" className="btn-ghost-cyan min-h-[50px]">
              <Stethoscope className="h-5 w-5" aria-hidden />
              Doctor Login
            </Link>
          </div>
          <ul className="mt-8 space-y-2.5 text-sm text-portal-pale-2">
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-portal-cyan" aria-hidden />
              Role-based access for patients, doctors, and administrators.
            </li>
            <li className="flex items-start gap-2">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-portal-cyan" aria-hidden />
              Clear appointment statuses — no guessing about your booking.
            </li>
          </ul>
        </div>

        {/* Hero visual: logo floating in cyan glow rings with an ECG line,
            recreating the original portal's frameless glowing artwork. */}
        <div className="relative mx-auto w-full max-w-[540px]" aria-hidden="true">
          <div className="absolute inset-0 -z-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(53,213,255,0.28),transparent_65%)] blur-2xl" />
          <div className="absolute top-1/2 left-1/2 aspect-square w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-portal-cyan/25" />
          <div className="absolute top-1/2 left-1/2 aspect-square w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-portal-cyan/35 shadow-[0_0_40px_rgba(53,213,255,0.25)]" />
          <Plus className="absolute top-6 left-8 h-5 w-5 text-portal-cyan/60" />
          <Plus className="absolute top-16 right-10 h-4 w-4 text-portal-cyan/50" />
          <Plus className="absolute bottom-20 left-4 h-4 w-4 text-portal-cyan/40" />
          <Plus className="absolute right-6 bottom-10 h-5 w-5 text-portal-cyan/60" />
          <div className="relative px-6 py-14 sm:py-16">
            <div className="mx-auto w-fit rounded-3xl bg-white px-6 py-5 shadow-[0_0_50px_rgba(53,213,255,0.45)]">
              <Logo className="h-24 w-[300px] max-w-full sm:h-28 sm:w-[340px]" />
            </div>
            <svg
              viewBox="0 0 480 70"
              className="mx-auto mt-8 w-full max-w-[440px] drop-shadow-[0_0_10px_rgba(53,213,255,0.8)]"
              fill="none"
            >
              <polyline
                points="0,35 150,35 175,35 195,12 215,58 232,35 320,35 340,35 358,18 375,52 390,35 480,35"
                stroke="#35d5ff"
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <div className="mt-6 grid grid-cols-2 gap-3 text-center">
              {[
                { icon: CalendarCheck, label: 'Appointments', hint: 'Book a time slot' },
                { icon: Stethoscope, label: 'Doctors', hint: 'By specialization' },
                { icon: ClipboardList, label: 'Records', hint: 'Diagnosis & prescription' },
                { icon: HeartPulse, label: 'Blood Donors', hint: 'By group & city' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-portal-cyan/25 bg-portal-card/80 px-3 py-4 shadow-[0_0_20px_rgba(53,213,255,0.12)]"
                >
                  <item.icon className="mx-auto h-7 w-7 text-portal-cyan" />
                  <p className="mt-2 text-sm font-semibold text-white">{item.label}</p>
                  <p className="text-xs text-portal-pale-2">{item.hint}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="scroll-mt-28 py-[60px] sm:py-[90px]" aria-labelledby="services-heading">
        <SectionHeading
          id="services-heading"
          sub="Everything you need for better healthcare, all in one place."
        >
          Our Healthcare Services
        </SectionHeading>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="portal-card portal-card-hover flex flex-col items-center p-9 text-center"
            >
              <div className="portal-icon-tile h-[75px] w-[75px]">
                <feature.icon className="h-9 w-9" aria-hidden />
              </div>
              <h3 className="mt-6 text-xl font-bold text-portal-cyan">{feature.title}</h3>
              <p className="mt-3 flex-1 text-base leading-relaxed text-portal-pale">{feature.text}</p>
              <Link to={getStartedTo} className="btn-ghost-cyan mt-6 px-6! py-2.5! text-sm">
                {feature.action}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Book an appointment */}
      <section className="py-[60px] sm:py-[90px]" aria-labelledby="book-heading">
        <SectionHeading id="book-heading">Book an Appointment</SectionHeading>
        <div className="portal-card mx-auto mt-12 max-w-3xl px-6 py-12 text-center sm:px-12">
          {profile ? (
            <>
              <CalendarCheck className="mx-auto h-12 w-12 text-portal-cyan" aria-hidden />
              <h3 className="glow-text mt-5 text-2xl font-bold text-portal-cyan">
                Ready When You Are
              </h3>
              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-portal-pale">
                Choose a doctor, pick a date and time slot, and confirm your booking from your
                dashboard.
              </p>
              <Link to={bookTo} className="btn-glow mt-7 min-h-[50px]">
                Book Appointment
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            </>
          ) : (
            <>
              <Lock className="mx-auto h-12 w-12 text-portal-cyan" aria-hidden />
              <h3 className="glow-text mt-5 text-2xl font-bold text-portal-cyan">Login Required</h3>
              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-portal-pale">
                Login to your account to request an appointment. Please sign in before booking an
                appointment.
              </p>
              <Link to="/login" className="btn-glow mt-7 min-h-[50px]">
                Login Now
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Benefits */}
      <section className="grid gap-6 py-[60px] sm:py-[90px] lg:grid-cols-2" aria-label="Benefits for patients and doctors">
        <article className="portal-card p-8 sm:p-10">
          <div className="flex items-center gap-4">
            <div className="portal-icon-tile h-[60px] w-[60px] shrink-0">
              <Users className="h-7 w-7" aria-hidden />
            </div>
            <h2 className="glow-text text-2xl font-bold text-portal-cyan">For Patients</h2>
          </div>
          <ul className="mt-6 space-y-3 text-[15px] leading-relaxed text-portal-pale">
            {PATIENT_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-portal-cyan" aria-hidden />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <Link to={getStartedTo} className="btn-glow mt-8">
            {profile ? 'Open Your Dashboard' : 'Create a Patient Account'}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </article>

        <article className="portal-card p-8 sm:p-10">
          <div className="flex items-center gap-4">
            <div className="portal-icon-tile h-[60px] w-[60px] shrink-0">
              <Stethoscope className="h-7 w-7" aria-hidden />
            </div>
            <h2 className="glow-text text-2xl font-bold text-portal-cyan">For Doctors</h2>
          </div>
          <ul className="mt-6 space-y-3 text-[15px] leading-relaxed text-portal-pale">
            {DOCTOR_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-portal-cyan" aria-hidden />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <Link to={getStartedTo} className="btn-ghost-cyan mt-8">
            {profile ? 'Open Your Dashboard' : 'Register as a Doctor'}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </article>
      </section>

      {/* How booking works */}
      <section className="py-[60px] sm:py-[90px]" aria-labelledby="how-heading">
        <SectionHeading
          id="how-heading"
          sub="Four simple steps from finding a doctor to receiving your medical record."
        >
          How Booking Works
        </SectionHeading>
        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BOOKING_STEPS.map((step, index) => (
            <li key={step.title} className="portal-card portal-card-hover relative p-8 text-center">
              <span className="glow-text absolute top-5 right-6 text-3xl font-extrabold text-portal-cyan/50" aria-hidden>
                {index + 1}
              </span>
              <div className="portal-icon-tile mx-auto h-[75px] w-[75px]">
                <step.icon className="h-9 w-9" aria-hidden />
              </div>
              <h3 className="mt-6 text-lg font-bold text-portal-cyan">{step.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-portal-pale">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Medical records + blood donors */}
      <section className="grid gap-6 py-[60px] sm:py-[90px] lg:grid-cols-2">
        <article className="portal-card p-8 sm:p-10" aria-labelledby="records-heading">
          <div className="flex items-center gap-4">
            <div className="portal-icon-tile h-[60px] w-[60px] shrink-0">
              <ClipboardList className="h-7 w-7" aria-hidden />
            </div>
            <h2 id="records-heading" className="glow-text text-2xl font-bold text-portal-cyan">
              Your Medical Records, Organised
            </h2>
          </div>
          <p className="mt-5 text-[15px] leading-relaxed text-portal-pale">
            When a doctor completes your visit, they can record the diagnosis, prescription, and
            any notes from the consultation. You can open your records from your dashboard at any
            time — useful for follow-up visits, remembering a prescription, or sharing your
            history with another doctor.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-portal-pale">
            Records are linked to you and the treating doctor, and access is limited by role, so
            your health information is not visible to other patients.
          </p>
          <Link to={getStartedTo} className="btn-ghost-cyan mt-7">
            {profile ? 'View Your Dashboard' : 'Get Started to View Records'}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </article>

        <article className="portal-card p-8 sm:p-10" aria-labelledby="donors-heading">
          <div className="flex items-center gap-4">
            <div className="portal-icon-tile h-[60px] w-[60px] shrink-0">
              <Droplets className="h-7 w-7" aria-hidden />
            </div>
            <h2 id="donors-heading" className="glow-text text-2xl font-bold text-portal-cyan">
              Find a Blood Donor — or Become One
            </h2>
          </div>
          <p className="mt-5 text-[15px] leading-relaxed text-portal-pale">
            In an emergency, finding a matching blood group nearby can save valuable time. The
            MediConnect donor directory lets you search by blood group and city and see who is
            currently available.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-portal-pale">
            Donors choose whether their phone number is shown in the directory, so contact
            details are only shared with consent.
          </p>
          <Link to={getStartedTo} className="btn-glow mt-7">
            {profile ? 'Open the Donor Directory' : 'Join as a Blood Donor'}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </article>
      </section>

      {/* About */}
      <section className="py-[60px] text-center sm:py-[90px]" aria-labelledby="about-heading">
        <SectionHeading id="about-heading">About MediConnect</SectionHeading>
        <p className="mx-auto mt-6 max-w-[850px] text-base leading-relaxed text-portal-pale sm:text-[17px]">
          MediConnect is a student healthcare management project designed to simplify appointment
          management, medical records and blood donor discovery. Connecting Patients, Doctors
          &amp; Better Healthcare — patients, doctors, and administrators each get a dashboard
          built for their role, in one simple and secure platform.
        </p>
        <Link to="/about" className="btn-ghost-cyan mt-8">
          Learn More About Us
          <ArrowRight className="h-5 w-5" aria-hidden />
        </Link>
      </section>

      {/* Contact */}
      <section className="py-[60px] sm:py-[90px]" aria-labelledby="contact-heading">
        <SectionHeading
          id="contact-heading"
          sub="Questions about MediConnect, your account, or an appointment? Reach the team using the details below, or send a message through the contact page."
        >
          Talk to Us
        </SectionHeading>
        <div className="portal-card mx-auto mt-12 max-w-4xl p-8 sm:p-10">
          {settings ? (
            <ul className="grid gap-6 text-[15px] sm:grid-cols-3">
              <li className="flex items-start gap-3">
                <div className="portal-icon-tile h-11 w-11 shrink-0 rounded-xl!">
                  <Mail className="h-5 w-5" aria-hidden />
                </div>
                <span>
                  <span className="block font-semibold text-white">Email</span>
                  <a href={`mailto:${settings.contactEmail}`} className="break-all text-portal-cyan hover:underline">
                    {settings.contactEmail}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <div className="portal-icon-tile h-11 w-11 shrink-0 rounded-xl!">
                  <Phone className="h-5 w-5" aria-hidden />
                </div>
                <span>
                  <span className="block font-semibold text-white">Phone</span>
                  <a href={`tel:${settings.contactPhone}`} className="text-portal-cyan hover:underline">
                    {settings.contactPhone}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <div className="portal-icon-tile h-11 w-11 shrink-0 rounded-xl!">
                  <MapPin className="h-5 w-5" aria-hidden />
                </div>
                <span>
                  <span className="block font-semibold text-white">Address</span>
                  <span className="text-portal-pale">{settings.address}</span>
                </span>
              </li>
            </ul>
          ) : (
            <p className="text-center text-[15px] text-portal-pale">
              Contact details are available on the contact page.
            </p>
          )}
          <div className="mt-8 text-center">
            <Link to="/contact" className="btn-glow">
              Contact Us
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="pb-[90px]" aria-labelledby="cta-heading">
        <div className="portal-card px-6 py-14 text-center sm:px-10">
          <HeartPulse className="mx-auto h-12 w-12 text-portal-cyan drop-shadow-[0_0_14px_rgba(53,213,255,0.7)]" aria-hidden />
          <h2 id="cta-heading" className="glow-text mt-5 text-3xl font-bold text-portal-cyan sm:text-[36px]">
            Ready to Connect Your Healthcare?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-portal-pale">
            Create your account as a patient or doctor and manage appointments, records, and blood
            donor information from one simple dashboard.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link to={getStartedTo} className="btn-glow min-h-[50px] min-w-[170px]">
              {getStartedLabel}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
            {!profile && (
              <Link to="/login" className="btn-ghost-cyan min-h-[50px]">
                Login
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
