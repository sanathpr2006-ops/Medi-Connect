/**
 * @file src/services/chatbot.js
 * MediConnect Assistant brain: hybrid routing, modelled on the user's previous chatbot.
 *
 * 1. MediConnect DATA questions are answered deterministically from
 *    the app's data layer (demo or Supabase mode — same interface),
 *    scoped to who is signed in. Role privacy is enforced here:
 *    patients only ever see their own data, doctors only their
 *    assigned patients, admin gets aggregates. Blocked questions get
 *    a redirect with NO numbers leaked.
 * 2. Clearly GENERAL questions are routed to the real AI by the
 *    component (services/aiClient.js) with a prompt containing zero
 *    personal/medical data (services/aiPrompts.js), labelled
 *    "AI-generated" in the UI.
 * 3. Data-referencing questions the engine cannot match get an
 *    honest engine fallback — they are NEVER sent to the AI, so
 *    account data can never leak into an AI prompt by accident.
 *
 * Conversation memory is intentionally short: the last data intent,
 * so follow-ups like "and the pending ones?" keep their meaning.
 * General Q&A is standalone and never touches this memory.
 */

import { computeRevenue, todayISO, addDaysISO } from '../lib/domain';
import { BLOOD_GROUPS } from '../lib/types';

const ACTIVE = ['PENDING', 'CONFIRMED'];

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function fmtMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function apptLine(a, who) {
  const person = who === 'doctor' ? a.patientName : a.doctorName;
  const spec = who === 'doctor' ? '' : a.specialization ? ` (${a.specialization})` : '';
  return `• ${fmtDate(a.date)} at ${a.time} — ${person}${spec} — ${a.status}${a.reason ? ` — ${a.reason}` : ''}`;
}

function byDateTimeAsc(list) {
  return [...list].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

/** Role-aware suggestion chips shown in the panel. */
export function chatSuggestionsFor(profile) {
  if (!profile) {
    return ['How do I book an appointment?', 'What is hypertension?', 'How to make roti?'];
  }
  if (profile.role === 'DOCTOR') {
    return [
      'My appointments today',
      'Pending appointments',
      'My patients',
      'Explain photosynthesis',
    ];
  }
  if (profile.role === 'ADMIN') {
    return ['Total revenue', 'How many patients and doctors?', 'Pending payments', 'How to make roti?'];
  }
  return [
    'My next appointment',
    'My appointments',
    'Which doctors are available?',
    'Find O+ blood donors',
    'How to make roti?',
  ];
}

/** Opening message, aware of who is signed in. */
export function greetingFor(profile) {
  if (!profile) {
    return 'Hello! I am the MediConnect Assistant. Ask me any general question, or sign in and ask about your appointments, doctors and blood donors.';
  }
  const first = profile.fullName.replace(/^Dr\.\s*/i, '').split(' ')[0];
  if (profile.role === 'DOCTOR') {
    return `Hello Dr. ${first}! Ask about your appointments today, pending appointments or your patients — or ask any general question.`;
  }
  if (profile.role === 'ADMIN') {
    return `Hello ${first}! Ask about total revenue, patient/doctor counts or pending payments — or ask any general question.`;
  }
  return `Hello ${first}! Ask about your appointments, medical records, available doctors or blood donors — or ask any general question, like "how to make roti?".`;
}

const SPECIALIZATION_STEMS = [
  ['cardio', 'Cardiology'],
  ['ortho', 'Orthopedics'],
  ['pediatric', 'Pediatrics'],
  ['paediatric', 'Pediatrics'],
  ['child specialist', 'Pediatrics'],
  ['derma', 'Dermatology'],
  ['skin', 'Dermatology'],
  ['general medicine', 'General Medicine'],
  ['general physician', 'General Medicine'],
  ['gynec', 'Gynecology'],
  ['neuro', 'Neurology'],
  ['dent', 'Dentistry'],
  ['eye', 'Ophthalmology'],
  ['ophthal', 'Ophthalmology'],
  ['ent', 'ENT'],
  ['psychiatr', 'Psychiatry'],
];

function specializationIn(q) {
  for (const [stem, label] of SPECIALIZATION_STEMS) {
    // Word-boundary match: "patients" must not trigger the ENT stem.
    if (new RegExp(`\\b${stem}`).test(q)) return label;
  }
  return null;
}

function bloodGroupIn(question) {
  const match = question.match(/\b(AB|A|B|O)\s*([+-])/i);
  if (!match) return null;
  const group = `${match[1].toUpperCase()}${match[2]}`;
  return BLOOD_GROUPS.includes(group) ? group : null;
}

function cityIn(question) {
  const match = question.match(/\bin\s+([A-Za-z][A-Za-z ]*?)\s*\??$/);
  if (!match) return null;
  const city = match[1].trim();
  // Avoid swallowing phrases like "in my city" / "in the directory".
  if (/^(my|the|this|that)\b/i.test(city)) return null;
  return city;
}

/**
 * Classify a question.
 * @returns {{ route: 'data'|'general'|'fallback', intent: string|null, filter?: string }}
 */
export function classifyQuestion(question, profile, memory = {}) {
  const raw = String(question ?? '').trim();
  const q = raw.toLowerCase();
  if (!q) return { route: 'fallback', intent: null };

  if (/^(hi|hello|hey|namaste)\b/.test(q) || q === 'help' || /what can you do/.test(q)) {
    return { route: 'data', intent: 'greeting' };
  }
  if (/how (do|to) (i )?(book|register|sign up|login|log in|sign in)/.test(q) || /how does mediconnect work/.test(q)) {
    return { route: 'data', intent: 'howto' };
  }

  const role = profile?.role ?? null;

  // Privacy-blocked intents are still data route: the engine answers
  // with a redirect and leaks nothing; they never reach the AI.
  if (/revenue|total (income|earnings|collection)/.test(q) && role !== 'ADMIN') {
    return { route: 'data', intent: 'blocked', filter: 'revenue' };
  }
  if (/how many (patients|appointments|users)/.test(q) && role !== 'ADMIN') {
    return { route: 'data', intent: 'blocked', filter: 'counts' };
  }
  if (
    /(another|other) patient/.test(q) ||
    /(appointments?|records?|prescriptions?) of [a-z]/.test(q) ||
    /patient'?s (appointments?|records?|details)/.test(q)
  ) {
    if (role !== 'ADMIN') return { route: 'data', intent: 'blocked', filter: 'other-patient' };
  }
  if (/pending payments?/.test(q) && role !== 'ADMIN') {
    return { route: 'data', intent: 'blocked', filter: 'payments' };
  }

  // Follow-ups using conversation memory: "and the pending ones?",
  // "what about tomorrow?"
  if (
    memory.lastIntent &&
    memory.lastIntent.startsWith('appointments') &&
    /^(and|what about|how about)\b/.test(q) &&
    q.length < 60
  ) {
    return { route: 'data', intent: 'appointments', filter: q };
  }

  const mentionsAppointments =
    /appointment|booking|visit|schedule/.test(q) && !/why|delayed|running late/.test(q);
  if (mentionsAppointments) {
    if (/next|upcoming|nearest/.test(q)) return { route: 'data', intent: 'next-appointment' };
    return { route: 'data', intent: 'appointments', filter: q };
  }
  if (/medical records?|my records?|prescriptions?|diagnosis|reports?/.test(q) && /\bmy\b|show|view|list/.test(q)) {
    return { route: 'data', intent: 'records' };
  }
  if (/my patients|assigned patients|patient list/.test(q)) {
    return { route: 'data', intent: 'my-patients' };
  }
  if (/blood donors?|donors? (near|in|available)|find .*donors?|donor directory/.test(q) || (bloodGroupIn(raw) && /donor|find|search|need|available/.test(q))) {
    return { route: 'data', intent: 'donors' };
  }
  if (
    /doctors? (available|list)|available doctors?|which doctors?|list (of )?doctors?|find (a )?doctor|specialists?/.test(q) ||
    (specializationIn(q) && /doctor|specialist|available|find|list|consult/.test(q))
  ) {
    return { route: 'data', intent: 'doctors' };
  }
  if (/my payments?|payment (history|status)|how much (did i|have i) paid|my bills?/.test(q)) {
    return { route: 'data', intent: 'my-payments' };
  }
  if (role === 'ADMIN') {
    if (/revenue|income|earnings|collected/.test(q)) return { route: 'data', intent: 'revenue' };
    if (/pending payments?/.test(q)) return { route: 'data', intent: 'pending-payments' };
    if (/how many|total (patients|doctors|appointments|donors)|counts?|statistics|stats/.test(q)) {
      return { route: 'data', intent: 'counts' };
    }
  }

  // Data-referencing but unmatched: engine fallback, never AI.
  if (
    /\bmy\b/.test(q) ||
    /appointment|booking|donor|revenue|payment|medical record|prescription|patient|doctor/.test(q) &&
      /\b(show|list|check|status|when|where|who|how many|total)\b/.test(q)
  ) {
    return { route: 'fallback', intent: null };
  }

  return { route: 'general', intent: null };
}

function fallbackText(profile) {
  if (!profile) {
    return 'I could not match that to MediConnect data. Sign in to ask about your appointments, records, doctors and donors — or ask any general question.';
  }
  const examples =
    profile.role === 'ADMIN'
      ? '"total revenue", "how many patients and doctors?", "pending payments"'
      : profile.role === 'DOCTOR'
        ? '"my appointments today", "pending appointments", "my patients"'
        : '"my next appointment", "my appointments", "which doctors are available?", "find O+ blood donors"';
  return `I could not match that to your MediConnect data, so I have not guessed. Try: ${examples} — or ask any general question.`;
}

function blockedText(filter, profile) {
  if (!profile) {
    return 'That is MediConnect account data. Please sign in first — then I can answer about your own appointments, records, doctors and donors.';
  }
  if (filter === 'revenue' || filter === 'counts' || filter === 'payments') {
    return 'That information is available only to the MediConnect admin. I can help with your own appointments, records, doctors and blood donors instead.';
  }
  return 'I can only share your own MediConnect information — other patients\' details are private. Ask about your appointments or records instead.';
}

async function appointmentsFor(profile, service) {
  if (profile.role === 'PATIENT') {
    return { list: await service.listAppointments({ patientId: profile.id }), who: 'patient' };
  }
  if (profile.role === 'DOCTOR') {
    const doctor = await service.getDoctorByUserId(profile.id);
    if (!doctor) return { list: [], who: 'doctor', noDoctorProfile: true };
    return { list: await service.listAppointments({ doctorId: doctor.doctorId }), who: 'doctor' };
  }
  return { list: await service.listAppointments(), who: 'admin' };
}

function filterAppointments(list, filterText) {
  const q = filterText ?? '';
  const today = todayISO();
  let out = list;
  let label = '';
  if (/today/.test(q)) {
    out = out.filter((a) => a.date === today);
    label = 'today';
  } else if (/tomorrow/.test(q)) {
    out = out.filter((a) => a.date === addDaysISO(today, 1));
    label = 'tomorrow';
  } else if (/upcoming|future|next/.test(q)) {
    out = out.filter((a) => a.date >= today && ACTIVE.includes(a.status));
    label = 'upcoming';
  }
  for (const status of ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED']) {
    if (q.includes(status.toLowerCase())) {
      out = out.filter((a) => a.status === status);
      label = label ? `${label} ${status.toLowerCase()}` : status.toLowerCase();
    }
  }
  return { list: byDateTimeAsc(out), label };
}

/**
 * Answer a data/fallback question from the data layer.
 * @param {{ question: string, profile: object|null, service: object, memory?: object }} args
 * @returns {Promise<{ text: string, memory: object }>}
 */
export async function answerDataQuestion({ question, profile, service, memory = {} }) {
  const classified = classifyQuestion(question, profile, memory);
  const q = String(question ?? '').toLowerCase();
  const keep = (intent) => ({ lastIntent: intent });

  if (classified.route === 'fallback') {
    return { text: fallbackText(profile), memory };
  }
  if (classified.intent === 'greeting') {
    return { text: greetingFor(profile), memory };
  }
  if (classified.intent === 'howto') {
    return {
      text:
        'To book an appointment: sign in as a patient, open "Book Appointment", choose a doctor, pick a date and an available time slot, enter the reason, and confirm. You will see the booking under "My Appointments" and its status updates when the doctor confirms. New here? Use Register to create a patient or doctor account first.',
      memory,
    };
  }
  if (!profile) {
    return {
      text: 'That is MediConnect account data. Please sign in first — then I can answer about your own appointments, records, doctors and donors. General questions work without signing in.',
      memory,
    };
  }
  if (classified.intent === 'blocked') {
    return { text: blockedText(classified.filter, profile), memory };
  }

  switch (classified.intent) {
    case 'next-appointment': {
      const { list, who, noDoctorProfile } = await appointmentsFor(profile, service);
      if (noDoctorProfile) return { text: 'Your doctor profile is not linked yet, so I cannot see your schedule. Please contact the admin.', memory };
      const today = todayISO();
      const upcoming = byDateTimeAsc(list.filter((a) => a.date >= today && ACTIVE.includes(a.status)));
      if (upcoming.length === 0) {
        return {
          text:
            profile.role === 'PATIENT'
              ? 'You have no upcoming appointments. You can book one from "Book Appointment".'
              : 'No upcoming appointments on the schedule.',
          memory: keep('appointments'),
        };
      }
      const next = upcoming[0];
      return {
        text: `Your next appointment:\n${apptLine(next, who)}${upcoming.length > 1 ? `\nYou have ${upcoming.length} upcoming appointments in total.` : ''}`,
        memory: keep('appointments'),
      };
    }
    case 'appointments': {
      const { list, who, noDoctorProfile } = await appointmentsFor(profile, service);
      if (noDoctorProfile) return { text: 'Your doctor profile is not linked yet, so I cannot see your schedule. Please contact the admin.', memory };
      const { list: filtered, label } = filterAppointments(list, classified.filter ?? q);
      const heading =
        profile.role === 'ADMIN'
          ? `Appointments${label ? ` (${label})` : ''}: ${filtered.length}`
          : `Your ${label ? `${label} ` : ''}appointments: ${filtered.length}`;
      if (filtered.length === 0) return { text: `${heading}. Nothing to show.`, memory: keep('appointments') };
      const lines = filtered.slice(0, 8).map((a) => apptLine(a, who === 'admin' ? 'patient' : who));
      const more = filtered.length > 8 ? `\n…and ${filtered.length - 8} more in the Appointments page.` : '';
      return { text: `${heading}\n${lines.join('\n')}${more}`, memory: keep('appointments') };
    }
    case 'records': {
      if (profile.role === 'ADMIN') {
        return { text: 'Medical records belong to patients and their doctors; as admin I can share counts and revenue instead. Try "how many patients and doctors?".', memory };
      }
      const filter =
        profile.role === 'PATIENT'
          ? { patientId: profile.id }
          : { doctorId: (await service.getDoctorByUserId(profile.id))?.doctorId };
      if (profile.role === 'DOCTOR' && !filter.doctorId) {
        return { text: 'Your doctor profile is not linked yet, so I cannot see records. Please contact the admin.', memory };
      }
      const records = await service.listRecords(filter);
      if (records.length === 0) return { text: 'No medical records found.', memory: keep('records') };
      const lines = records
        .slice(0, 5)
        .map(
          (r) =>
            `• ${fmtDate(r.recordDate)} — ${profile.role === 'PATIENT' ? r.doctorName : r.patientName} — ${r.diagnosis}`,
        );
      return {
        text: `${profile.role === 'PATIENT' ? 'Your medical records' : 'Records you created'}: ${records.length}\n${lines.join('\n')}${records.length > 5 ? `\n…and ${records.length - 5} more in Medical Records.` : ''}`,
        memory: keep('records'),
      };
    }
    case 'my-patients': {
      if (profile.role !== 'DOCTOR') {
        return { text: blockedText('other-patient', profile), memory };
      }
      const doctor = await service.getDoctorByUserId(profile.id);
      if (!doctor) return { text: 'Your doctor profile is not linked yet. Please contact the admin.', memory };
      const patients = await service.patientsForDoctor(doctor.doctorId);
      if (patients.length === 0) return { text: 'No patients have appointments with you yet.', memory: keep('my-patients') };
      const lines = patients
        .slice(0, 8)
        .map((p) => `• ${p.profile.fullName} — ${p.appointmentCount} appointment(s)${p.lastVisit ? `, last completed visit ${fmtDate(p.lastVisit)}` : ''}`);
      return { text: `Your patients: ${patients.length}\n${lines.join('\n')}`, memory: keep('my-patients') };
    }
    case 'doctors': {
      const spec = specializationIn(q);
      let doctors = await service.listDoctors({ activeOnly: true });
      if (spec) doctors = doctors.filter((d) => d.specialization.toLowerCase().includes(spec.toLowerCase().split(' ')[0]));
      if (doctors.length === 0) {
        return { text: spec ? `No ${spec} doctors are currently available for booking.` : 'No doctors are currently available for booking.', memory: keep('doctors') };
      }
      const lines = doctors
        .slice(0, 8)
        .map((d) => `• ${d.fullName} — ${d.specialization} — ${d.qualification} — fee ${fmtMoney(d.consultationFee)}`);
      return {
        text: `${spec ? `${spec} doctors` : 'Doctors'} available for booking: ${doctors.length}\n${lines.join('\n')}`,
        memory: keep('doctors'),
      };
    }
    case 'donors': {
      const group = bloodGroupIn(question);
      const city = cityIn(question);
      const donors = (await service.listDonors({ bloodGroup: group ?? 'ALL', city: city ?? '' })).filter(
        (d) => d.isAvailable,
      );
      if (donors.length === 0) {
        return {
          text: `No available ${group ? `${group} ` : ''}blood donors found${city ? ` in ${city}` : ''}. Try another blood group or city in the Blood Donor Directory.`,
          memory: keep('donors'),
        };
      }
      const lines = donors
        .slice(0, 8)
        .map((d) => `• ${d.donorName} — ${d.bloodGroup} — ${d.city}${d.phone ? ` — ${d.phone}` : ' — contact via directory (phone not shared)'}`);
      return {
        text: `Available ${group ? `${group} ` : ''}blood donors${city ? ` in ${city}` : ''}: ${donors.length}\n${lines.join('\n')}`,
        memory: keep('donors'),
      };
    }
    case 'my-payments': {
      if (profile.role !== 'PATIENT') {
        return { text: blockedText('payments', profile), memory };
      }
      const payments = await service.listPayments({ patientId: profile.id });
      if (payments.length === 0) return { text: 'You have no payment records yet.', memory: keep('my-payments') };
      const summary = computeRevenue(payments);
      return {
        text: `Your payments: ${payments.length} record(s). Paid ${fmtMoney(summary.collected)}, pending ${fmtMoney(summary.pending)}${summary.refunded ? `, refunded ${fmtMoney(summary.refunded)}` : ''}. Details are in your appointments.`,
        memory: keep('my-payments'),
      };
    }
    case 'revenue': {
      const payments = await service.listPayments();
      const summary = computeRevenue(payments);
      return {
        text: `Total collected revenue (paid only): ${fmtMoney(summary.collected)} from ${summary.paidCount} paid payment(s). Pending: ${fmtMoney(summary.pending)}. Failed: ${fmtMoney(summary.failed)}. Refunded: ${fmtMoney(summary.refunded)}.`,
        memory: keep('revenue'),
      };
    }
    case 'pending-payments': {
      const pending = await service.listPayments({ status: 'PENDING' });
      const total = pending.reduce((sum, p) => sum + p.amount, 0);
      return {
        text: `Pending payments: ${pending.length}, totalling ${fmtMoney(total)}. See Payment Management for details.`,
        memory: keep('pending-payments'),
      };
    }
    case 'counts': {
      const [patients, doctors, appointments, donors] = await Promise.all([
        service.listProfiles('PATIENT'),
        service.listDoctors(),
        service.listAppointments(),
        service.listDonorsAdmin(),
      ]);
      return {
        text: `MediConnect totals — Patients: ${patients.length}. Doctors: ${doctors.length}. Appointments: ${appointments.length}. Blood donors registered: ${donors.length}.`,
        memory: keep('counts'),
      };
    }
    default:
      return { text: fallbackText(profile), memory };
  }
}
