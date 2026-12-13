/**
 * Core engine bridge.
 *
 * The heavy logic (appointment slots, blood donor matching, revenue
 * aggregation, transitions, validation) is implemented in Rust
 * (crates/mediconnect-core) and compiled to WebAssembly in src/wasm/.
 * This module lazily loads that WASM and calls it with JSON in/out.
 *
 * If WebAssembly cannot load (very old browser, blocked file), every
 * function falls back to the pure-JavaScript implementation below, which
 * mirrors the Rust behaviour exactly. The app therefore never breaks;
 * it just runs the same logic in JavaScript.
 */

import {
  allowedTransitions,
  canTransition,
  computeRevenue,
  isValidEmail,
  passwordProblems,
  todayISO,
  validateBooking as validateBookingJs,
} from '../lib/domain.js';

let wasmReady = null;
let engineKind = 'javascript-fallback';

/** Which implementation is active: 'rust-wasm' or 'javascript-fallback'. */
export function activeEngine() {
  return engineKind;
}

async function loadWasm() {
  if (wasmReady) return wasmReady;
  wasmReady = (async () => {
    try {
      const mod = await import('../wasm/mediconnect_core.js');
      const { wasmBytes } = await import('../wasm/mediconnect_core_wasm.js');
      await mod.default({ module_or_path: wasmBytes() });
      engineKind = 'rust-wasm';
      return mod;
    } catch {
      engineKind = 'javascript-fallback';
      return null;
    }
  })();
  return wasmReady;
}

/**
 * Call a Rust export with a JSON payload. Returns the parsed result, or
 * null when WASM is unavailable / returned an error (caller falls back).
 */
async function callRust(fnName, payload) {
  const mod = await loadWasm();
  if (!mod || typeof mod[fnName] !== 'function') return null;
  try {
    const parsed = JSON.parse(mod[fnName](JSON.stringify(payload)));
    if (parsed && typeof parsed === 'object' && 'error' in parsed) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Pure-JavaScript fallback implementations (mirror the Rust crate exactly).
// Exported for unit tests and parity checks.
// ---------------------------------------------------------------------------

function parseTime(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? ''));
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatTime(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function generateSlotsFallback(request) {
  const start = parseTime(request.start);
  const end = parseTime(request.end);
  if (start === null || end === null || !request.slotMinutes || end <= start) {
    return { slots: [], availableCount: 0 };
  }
  const breakStart = parseTime(request.breakStart);
  const breakEnd = parseTime(request.breakEnd);
  const nowMinutes = request.date === request.today ? parseTime(request.nowTime) : null;
  const isPastDate = request.date < request.today;
  const booked = new Set(request.booked ?? []);
  const slots = [];
  for (let cursor = start; cursor + request.slotMinutes <= end; cursor += request.slotMinutes) {
    const time = formatTime(cursor);
    const slotEnd = cursor + request.slotMinutes;
    const inBreak =
      breakStart !== null && breakEnd !== null && cursor < breakEnd && slotEnd > breakStart;
    let reason = null;
    if (isPastDate || (nowMinutes !== null && cursor <= nowMinutes)) reason = 'past';
    else if (inBreak) reason = 'break';
    else if (booked.has(time)) reason = 'booked';
    slots.push(reason ? { time, available: false, reason } : { time, available: true });
  }
  return { slots, availableCount: slots.filter((s) => s.available).length };
}

export function validateBookingFallback(request) {
  const error = validateBookingJs({
    doctorId: request.doctorId,
    date: request.date,
    time: request.time,
    reason: request.reason,
    slotTimes: request.slotTimes ?? [],
    existing: request.existing ?? [],
    today: request.today,
  });
  if (!error) return { ok: true };
  const codes = [
    [/select a doctor/, 'NO_DOCTOR'],
    [/select an appointment date/, 'NO_DATE'],
    [/in the past/, 'PAST_DATE'],
    [/select a time slot/, 'NO_TIME'],
    [/available time slots/, 'INVALID_SLOT'],
    [/reason/, 'NO_REASON'],
    [/already booked/, 'SLOT_TAKEN'],
  ];
  const found = codes.find(([pattern]) => pattern.test(error));
  return { ok: false, errorCode: found ? found[1] : 'INVALID', message: error };
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function canDonateFallback(donorGroup, recipientGroup) {
  const parse = (group) => {
    const g = String(group ?? '').trim().toUpperCase();
    if (!BLOOD_GROUPS.includes(g)) return null;
    return { abo: g.slice(0, -1), rh: g.endsWith('+') };
  };
  const donor = parse(donorGroup);
  const recipient = parse(recipientGroup);
  if (!donor || !recipient) return false;
  const aboOk =
    donor.abo === 'O' ||
    (donor.abo === 'A' && (recipient.abo === 'A' || recipient.abo === 'AB')) ||
    (donor.abo === 'B' && (recipient.abo === 'B' || recipient.abo === 'AB')) ||
    (donor.abo === 'AB' && recipient.abo === 'AB');
  const rhOk = !donor.rh || recipient.rh;
  return aboOk && rhOk;
}

export function compatibleGroupsFallback(recipientGroup) {
  return BLOOD_GROUPS.filter((g) => canDonateFallback(g, recipientGroup)).sort((a, b) =>
    a === recipientGroup ? -1 : b === recipientGroup ? 1 : 0,
  );
}

export function rankDonorsFallback(request) {
  const city = String(request.city ?? '').trim().toLowerCase();
  const ranked = (request.donors ?? [])
    .filter((d) => canDonateFallback(d.bloodGroup, request.neededGroup))
    .map((d) => {
      const sameCity = city !== '' && String(d.city ?? '').trim().toLowerCase() === city;
      let score = d.bloodGroup === request.neededGroup ? 100 : 60;
      if (d.isAvailable) score += 25;
      if (sameCity) score += 15;
      if (d.contactConsent) score += 5;
      return {
        donorId: d.donorId,
        donorName: d.donorName,
        score,
        matchType: d.bloodGroup === request.neededGroup ? 'exact' : 'compatible',
        sameCity,
      };
    })
    .sort((a, b) => b.score - a.score || a.donorName.localeCompare(b.donorName))
    .map(({ donorName: _name, ...rest }) => rest);
  return { ranked, compatibleGroups: compatibleGroupsFallback(request.neededGroup) };
}

export function aggregateStatsFallback(request) {
  const payments = request.payments ?? [];
  const appointments = request.appointments ?? [];
  const today = request.today ?? todayISO();
  const revenue = computeRevenue(payments);
  const counts = {
    total: appointments.length,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    rejected: 0,
    today: 0,
    upcoming: 0,
  };
  for (const a of appointments) {
    const key = String(a.status ?? '').toLowerCase();
    if (key in counts) counts[key] += 1;
    const active = a.status === 'PENDING' || a.status === 'CONFIRMED';
    if (active && a.date === today) counts.today += 1;
    if (active && a.date >= today) counts.upcoming += 1;
  }
  const byDoctor = new Map();
  const byMonth = new Map();
  for (const p of payments) {
    if (p.doctorName) {
      const entry = byDoctor.get(p.doctorName) ?? {
        key: p.doctorName,
        collected: 0,
        paidCount: 0,
        pending: 0,
      };
      if (p.status === 'PAID') {
        entry.collected += p.amount;
        entry.paidCount += 1;
      } else if (p.status === 'PENDING') entry.pending += p.amount;
      byDoctor.set(p.doctorName, entry);
    }
    if (p.status === 'PAID') {
      const when = p.paidAt && p.paidAt.length >= 7 ? p.paidAt : p.createdAt ?? '';
      if (when.length >= 7) {
        const month = when.slice(0, 7);
        const entry = byMonth.get(month) ?? { key: month, collected: 0, paidCount: 0, pending: 0 };
        entry.collected += p.amount;
        entry.paidCount += 1;
        byMonth.set(month, entry);
      }
    }
  }
  return {
    revenue,
    appointments: counts,
    revenueByDoctor: [...byDoctor.values()].sort(
      (a, b) => b.collected - a.collected || a.key.localeCompare(b.key),
    ),
    revenueByMonth: [...byMonth.values()].sort((a, b) => a.key.localeCompare(b.key)),
  };
}

export function validateTransitionFallback(request) {
  const targets = allowedTransitions(request.from, request.actor);
  return {
    allowed: canTransition(request.from, request.to) && targets.includes(request.to),
    allowedTargets: targets,
  };
}

export function validateInputFallback(request) {
  return {
    emailValid: request.email == null ? null : isValidEmail(request.email),
    passwordProblems: request.password == null ? [] : passwordProblems(request.password),
    phoneValid:
      request.phone == null
        ? null
        : /^[+0-9\s\-()]+$/.test(request.phone) &&
          request.phone.replace(/\D/g, '').length >= 10 &&
          request.phone.replace(/\D/g, '').length <= 15,
  };
}

// ---------------------------------------------------------------------------
// Public API: Rust WASM when available, JS fallback otherwise.
// ---------------------------------------------------------------------------

export async function generateSlots(request) {
  return (await callRust('generate_slots', request)) ?? generateSlotsFallback(request);
}

export async function validateBooking(request) {
  return (await callRust('validate_booking', request)) ?? validateBookingFallback(request);
}

export async function rankDonors(request) {
  return (await callRust('rank_donors', request)) ?? rankDonorsFallback(request);
}

export async function bloodCompatibility(donor, recipient) {
  const result = await callRust('blood_compatibility', { donor, recipient });
  return (
    result ?? {
      compatible: canDonateFallback(donor, recipient),
      compatibleGroups: compatibleGroupsFallback(recipient),
    }
  );
}

export async function aggregateStats(request) {
  return (await callRust('aggregate_stats', request)) ?? aggregateStatsFallback(request);
}

export async function validateTransition(request) {
  return (
    (await callRust('validate_transition', request)) ?? validateTransitionFallback(request)
  );
}

export async function validateInput(request) {
  return (await callRust('validate_input', request)) ?? validateInputFallback(request);
}

/** Warm up the WASM module in the background (optional, fire-and-forget). */
export function warmUpEngine() {
  void loadWasm();
}
