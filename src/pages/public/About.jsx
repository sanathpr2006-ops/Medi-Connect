import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Droplets,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCog,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { roleHomePath } from '../../lib/domain';
import { Logo } from '../../components/ui';

const ROLE_CARDS = [
  {
    icon: Users,
    title: 'Patients',
    points: [
      'Browse doctors by specialization and book an appointment for a date and time slot.',
      'Track appointment status and cancel a booking when plans change.',
      'View medical records and prescriptions added by their doctors.',
      'See payment history linked to their appointments.',
      'Search the blood donor directory or register as a donor.',
    ],
  },
  {
    icon: Stethoscope,
    title: 'Doctors',
    points: [
      'Review appointment requests and confirm, reject, or complete them.',
      'Add medical records with diagnosis, prescription, and notes after a visit.',
      'Maintain their profile — specialization, qualification, experience, and fee.',
      'Set their availability so patients book only when they are accepting visits.',
      'See the patients who have booked appointments with them.',
    ],
  },
  {
    icon: UserCog,
    title: 'Administrators',
    points: [
      'Manage doctor listings and activate or deactivate doctor accounts.',
      'Oversee patients, appointments, payments, and blood donor entries.',
      'Update system settings such as contact details and appointment time slots.',
      'Read messages sent through the contact page and follow up.',
      'Keep the platform accurate, safe, and up to date for everyone.',
    ],
  },
];

const VALUES = [
  {
    icon: HeartHandshake,
    title: 'Care First',
    text: 'Healthcare is personal. MediConnect is designed to reduce waiting, confusion, and paperwork so patients and doctors can focus on care.',
  },
  {
    icon: Lock,
    title: 'Privacy by Role',
    text: 'Patients see their own information, doctors see their own appointments and patients, and administrators manage the system. Donor phone numbers are shared only with consent.',
  },
  {
    icon: ShieldCheck,
    title: 'Clear and Honest',
    text: 'Appointment statuses, payment states, and account information are shown exactly as they are — pending means pending, and confirmed means confirmed.',
  },
  {
    icon: Sparkles,
    title: 'Simple for Everyone',
    text: 'Clean screens, plain language, and a small number of steps for every task, so the platform works for first-time users as well as regular ones.',
  },
];

export default function About() {
  const { profile } = useAuth();
  const getStartedTo = profile ? roleHomePath(profile.role) : '/register';

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-[60px] sm:px-6 sm:py-[90px]">
      <div className="flex justify-center">
        <span className="rounded-3xl bg-white px-5 py-3 shadow-[0_0_45px_rgba(53,213,255,0.4)]">
          <Logo className="h-20 w-[260px] max-w-full sm:h-24 sm:w-[300px]" />
        </span>
      </div>
      <p className="glow-text mt-6 text-center text-sm font-bold tracking-wide text-portal-cyan uppercase">
        Connecting Patients, Doctors &amp; Better Healthcare.
      </p>

      <div className="mt-10 text-center">
        <h1 className="glow-text text-3xl font-bold text-portal-cyan sm:text-[42px] sm:leading-tight">
          About MediConnect
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-portal-pale-2">
          One simple, secure platform for appointments, medical records, and blood donor
          information.
        </p>
      </div>

      <section className="portal-card mt-12 p-8 sm:p-10" aria-labelledby="what-heading">
        <h2 id="what-heading" className="text-xl font-bold text-portal-cyan">
          What is MediConnect?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-portal-pale sm:text-base">
          MediConnect is a healthcare management platform that brings patients, doctors, and
          administrators together in one place. Patients can find a doctor, book an appointment,
          and later view the medical record from that visit. Doctors can manage their appointment
          requests, record diagnoses and prescriptions, and keep their profile and availability
          current. Administrators oversee the whole system — doctors, patients, appointments,
          payments, blood donors, and settings.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-portal-pale sm:text-base">
          The platform also includes a blood donor directory, so someone who needs blood can search
          by blood group and city, and willing donors can register to be found in an emergency.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-2xl border border-portal-cyan/25 bg-portal-input p-4">
            <CalendarCheck className="mt-0.5 h-6 w-6 shrink-0 text-portal-cyan" aria-hidden />
            <div>
              <p className="font-semibold text-portal-cyan">Appointments</p>
              <p className="text-sm text-portal-pale-2">Book, confirm, complete, or cancel with a clear status at every step.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-portal-cyan/25 bg-portal-input p-4">
            <ClipboardList className="mt-0.5 h-6 w-6 shrink-0 text-portal-cyan" aria-hidden />
            <div>
              <p className="font-semibold text-portal-cyan">Medical Records</p>
              <p className="text-sm text-portal-pale-2">Diagnosis, prescription, and notes stored against each patient.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-portal-cyan/25 bg-portal-input p-4">
            <Droplets className="mt-0.5 h-6 w-6 shrink-0 text-portal-cyan" aria-hidden />
            <div>
              <p className="font-semibold text-portal-cyan">Blood Donors</p>
              <p className="text-sm text-portal-pale-2">A searchable directory by blood group, city, and availability.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="portal-card mt-6 p-8 sm:p-10" aria-labelledby="mission-heading">
        <h2 id="mission-heading" className="text-xl font-bold text-portal-cyan">
          Our Mission
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-portal-pale sm:text-base">
          Our mission is to make everyday healthcare easier to reach and easier to manage. Finding
          the right doctor, booking a visit, remembering a prescription, or locating a blood donor
          should not depend on long phone calls or scattered paper records. MediConnect puts these
          tasks into one organised system that a patient, a doctor, or a small clinic team can use
          with confidence.
        </p>
      </section>

      <section className="mt-[90px]" aria-labelledby="roles-heading">
        <h2 id="roles-heading" className="glow-text text-center text-3xl font-bold text-portal-cyan sm:text-[42px] sm:leading-tight">
          What Each Role Can Do
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-base leading-relaxed text-portal-pale-2">
          Everyone signs in with their own account and sees a dashboard built for their role.
          Patient and doctor accounts can be created from the registration page; administrator
          accounts are managed by the MediConnect team.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {ROLE_CARDS.map((role) => (
            <article key={role.title} className="portal-card portal-card-hover p-8">
              <div className="flex items-center gap-3">
                <div className="portal-icon-tile h-[60px] w-[60px] shrink-0">
                  <role.icon className="h-6 w-6" aria-hidden />
                </div>
                <h3 className="text-lg font-bold text-portal-cyan">{role.title}</h3>
              </div>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-portal-pale">
                {role.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-[90px]" aria-labelledby="values-heading">
        <h2 id="values-heading" className="glow-text text-center text-3xl font-bold text-portal-cyan sm:text-[42px] sm:leading-tight">
          Our Values
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {VALUES.map((value) => (
            <article key={value.title} className="portal-card portal-card-hover p-8">
              <div className="flex items-center gap-3">
                <div className="portal-icon-tile h-[60px] w-[60px] shrink-0">
                  <value.icon className="h-6 w-6" aria-hidden />
                </div>
                <h3 className="text-lg font-bold text-portal-cyan">{value.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-portal-pale">{value.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="portal-card mt-[90px] px-6 py-14 text-center sm:px-10" aria-labelledby="about-cta-heading">
        <h2 id="about-cta-heading" className="glow-text text-3xl font-bold text-portal-cyan sm:text-[36px]">
          Join MediConnect
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-portal-pale sm:text-base">
          Create a patient or doctor account and start managing your healthcare from one simple
          dashboard. Have a question first? Send us a message.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to={getStartedTo}
            className="btn-glow min-h-[50px] min-w-[170px]"
          >
            {profile ? 'Go to Your Dashboard' : 'Get Started'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            to="/contact"
            className="btn-ghost-cyan min-h-[50px]"
          >
            Contact Us
          </Link>
        </div>
      </section>
    </div>
  );
}
