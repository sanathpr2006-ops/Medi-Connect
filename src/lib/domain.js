/** Local calendar date as YYYY-MM-DD (never UTC-shifted). */
export function todayISO(now = new Date()) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
export function addDaysISO(baseISO, days) {
    const [y, m, d] = baseISO.split('-').map(Number);
    const date = new Date(y, m - 1, d + days);
    return todayISO(date);
}
export function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
/** Returns a list of problems with the password; empty means acceptable. */
export function passwordProblems(password) {
    const problems = [];
    if (password.length < 8)
        problems.push('at least 8 characters');
    if (!/[A-Za-z]/.test(password))
        problems.push('a letter');
    if (!/[0-9]/.test(password))
        problems.push('a number');
    return problems;
}
export function roleHomePath(role) {
    switch (role) {
        case 'ADMIN':
            return '/admin';
        case 'DOCTOR':
            return '/doctor';
        default:
            return '/patient';
    }
}
const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED'];
export function isActiveAppointment(a) {
    return ACTIVE_STATUSES.includes(a.status);
}
/**
 * Booking rules shared by both data implementations.
 * Returns an error message, or null when the booking is allowed.
 */
export function validateBooking(input) {
    const today = input.today ?? todayISO();
    if (!input.doctorId)
        return 'Please select a doctor.';
    if (!input.date)
        return 'Please select an appointment date.';
    if (input.date < today)
        return 'Appointment date cannot be in the past.';
    if (!input.time)
        return 'Please select a time slot.';
    if (input.slotTimes.length > 0 && !input.slotTimes.includes(input.time)) {
        return 'Please select one of the available time slots.';
    }
    if (!input.reason.trim())
        return 'Please enter the reason for the appointment.';
    const clash = input.existing.some((a) => a.doctorId === input.doctorId &&
        a.date === input.date &&
        a.time === input.time &&
        isActiveAppointment(a));
    if (clash) {
        return 'That time slot is already booked for this doctor. Please choose another slot.';
    }
    return null;
}
/** A patient may cancel a pending/confirmed appointment that is not in the past. */
export function canCancel(a, today = todayISO()) {
    return isActiveAppointment(a) && a.date >= today;
}
const TRANSITIONS = {
    PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
    CONFIRMED: ['COMPLETED', 'CANCELLED', 'REJECTED'],
    REJECTED: [],
    COMPLETED: [],
    CANCELLED: [],
};
export function canTransition(from, to) {
    return TRANSITIONS[from].includes(to);
}
/** Which target statuses an actor may set from the current status. */
export function allowedTransitions(from, actor) {
    const all = TRANSITIONS[from];
    if (actor === 'PATIENT')
        return all.filter((s) => s === 'CANCELLED');
    return all;
}
/** Only verified PAID payments count as collected revenue. */
export function computeRevenue(payments) {
    const summary = {
        collected: 0,
        pending: 0,
        failed: 0,
        refunded: 0,
        paidCount: 0,
    };
    for (const p of payments) {
        if (p.status === 'PAID') {
            summary.collected += p.amount;
            summary.paidCount += 1;
        }
        else if (p.status === 'PENDING')
            summary.pending += p.amount;
        else if (p.status === 'FAILED')
            summary.failed += p.amount;
        else if (p.status === 'REFUNDED')
            summary.refunded += p.amount;
    }
    return summary;
}
export function filterDonors(donors, filter = {}) {
    return donors.filter((d) => {
        if (filter.bloodGroup && filter.bloodGroup !== 'ALL' && d.bloodGroup !== filter.bloodGroup) {
            return false;
        }
        if (filter.city && !d.city.toLowerCase().includes(filter.city.trim().toLowerCase())) {
            return false;
        }
        if (filter.availableOnly && !d.isAvailable)
            return false;
        return true;
    });
}
/**
 * Directory privacy rule: a donor's phone is visible only with their
 * contact consent, to themselves, or to an admin.
 */
export function visibleDonorPhone(donor, viewer) {
    if (donor.contactConsent)
        return donor.phone;
    if (viewer.role === 'ADMIN')
        return donor.phone;
    if (viewer.userId && donor.userId === viewer.userId)
        return donor.phone;
    return null;
}
export function patientStats(appointments, today = todayISO()) {
    return {
        total: appointments.length,
        upcoming: appointments.filter((a) => isActiveAppointment(a) && a.date >= today).length,
        completed: appointments.filter((a) => a.status === 'COMPLETED').length,
        cancelled: appointments.filter((a) => a.status === 'CANCELLED').length,
    };
}
export function doctorStats(appointments, today = todayISO()) {
    return {
        today: appointments.filter((a) => a.date === today && a.status !== 'CANCELLED' && a.status !== 'REJECTED').length,
        total: appointments.length,
        completed: appointments.filter((a) => a.status === 'COMPLETED').length,
        pending: appointments.filter((a) => a.status === 'PENDING').length,
    };
}
export function formatMoney(amount) {
    return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
export function formatDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d)
        return iso;
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}
export function formatTime(hhmm) {
    const [hRaw, mRaw] = hhmm.split(':');
    const h = Number(hRaw);
    const m = Number(mRaw ?? 0);
    if (Number.isNaN(h))
        return hhmm;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}
export const DEFAULT_SLOT_TIMES = [
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
];
