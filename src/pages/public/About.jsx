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
import { Logo, PageTitle } from '../../components/ui';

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
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex justify-center">
        <Logo className="h-24 sm:h-28" />
      </div>
      <p className="mt-4 text-center text-sm font-bold tracking-wide text-primary uppercase">
        Connecting Patients, Doctors &amp; Better Healthcare.
      </p>

      <div className="mt-8">
        <PageTitle
          title="About MediConnect"
          subtitle="One simple, secure platform for appointments, medical records, and blood donor information."
        />
      </div>

      <section className="card p-6 sm:p-8" aria-labelledby="what-heading">
        <h2 id="what-heading" className="text-xl font-bold text-heading">
          What is MediConnect?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-body/90 sm:text-base">
          MediConnect is a healthcare management platform that brings patients, doctors, and
          administrators together in one place. Patients can find a doctor, book an appointment,
          and later view the medical record from that visit. Doctors can manage their appointment
          requests, record diagnoses and prescriptions, and keep their profile and availability
          current. Administrators oversee the whole system — doctors, patients, appointments,
          payments, blood donors, and settings.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-body/90 sm:text-base">
          The platform also includes a blood donor directory, so someone who needs blood can search
          by blood group and city, and willing donors can register to be found in an emergency.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl bg-table-head p-4">
            <CalendarCheck className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="font-semibold text-heading">Appointments</p>
              <p className="text-sm text-body/80">Book, confirm, complete, or cancel with a clear status at every step.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-table-head p-4">
            <ClipboardList className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="font-semibold text-heading">Medical Records</p>
              <p className="text-sm text-body/80">Diagnosis, prescription, and notes stored against each patient.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-table-head p-4">
            <Droplets className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="font-semibold text-heading">Blood Donors</p>
              <p className="text-sm text-body/80">A searchable directory by blood group, city, and availability.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="card mt-6 p-6 sm:p-8" aria-labelledby="mission-heading">
        <h2 id="mission-heading" className="text-xl font-bold text-heading">
          Our Mission
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-body/90 sm:text-base">
          Our mission is to make everyday healthcare easier to reach and easier to manage. Finding
          the right doctor, booking a visit, remembering a prescription, or locating a blood donor
          should not depend on long phone calls or scattered paper records. MediConnect puts these
          tasks into one organised system that a patient, a doctor, or a small clinic team can use
          with confidence.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="roles-heading">
        <h2 id="roles-heading" className="text-2xl font-bold text-heading">
          What Each Role Can Do
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body/85 sm:text-base">
          Everyone signs in with their own account and sees a dashboard built for their role.
          Patient and doctor accounts can be created from the registration page; administrator
          accounts are managed by the MediConnect team.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {ROLE_CARDS.map((role) => (
            <article key={role.title} className="card p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
                  <role.icon className="h-6 w-6" aria-hidden />
                </div>
                <h3 className="text-lg font-bold text-heading">{role.title}</h3>
              </div>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-body/90">
                {role.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="values-heading">
        <h2 id="values-heading" className="text-2xl font-bold text-heading">
          Our Values
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {VALUES.map((value) => (
            <article key={value.title} className="card p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-table-head text-primary">
                  <value.icon className="h-6 w-6" aria-hidden />
                </div>
                <h3 className="text-lg font-bold text-heading">{value.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-body/90">{value.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-2xl bg-primary px-6 py-10 text-center text-white sm:px-10" aria-labelledby="about-cta-heading">
        <h2 id="about-cta-heading" className="text-2xl font-bold sm:text-3xl">
          Join MediConnect
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
          Create a patient or doctor account and start managing your healthcare from one simple
          dashboard. Have a question first? Send us a message.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to={getStartedTo}
            className="inline-flex items-center gap-2 rounded-[0.625rem] bg-white px-5 py-2.5 font-semibold text-heading transition hover:bg-table-head"
          >
            {profile ? 'Go to Your Dashboard' : 'Get Started'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-[0.625rem] border border-white/70 px-5 py-2.5 font-semibold text-white transition hover:bg-white/10"
          >
            Contact Us
          </Link>
        </div>
      </section>
    </div>
  );
}
