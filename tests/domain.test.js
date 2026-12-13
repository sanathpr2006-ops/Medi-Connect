import { describe, expect, it } from 'vitest';
import { allowedTransitions, canCancel, canTransition, computeRevenue, doctorStats, filterDonors, formatMoney, formatTime, passwordProblems, patientStats, roleHomePath, validateBooking, visibleDonorPhone, } from '../src/lib/domain';
const TODAY = '2026-12-13';
const SLOTS = ['09:00', '10:00', '11:00'];
function appt(partial) {
    return {
        appointmentId: 'a1',
        patientId: 'p1',
        doctorId: 'd1',
        date: TODAY,
        time: '10:00',
        reason: 'Check-up',
        status: 'PENDING',
        createdAt: '',
        updatedAt: '',
        ...partial,
    };
}
describe('validateBooking', () => {
    const base = {
        doctorId: 'd1',
        date: '2026-12-14',
        time: '10:00',
        reason: 'Fever',
        slotTimes: SLOTS,
        existing: [],
        today: TODAY,
    };
    it('accepts a valid future booking', () => {
        expect(validateBooking(base)).toBeNull();
    });
    it('accepts a booking for today', () => {
        expect(validateBooking({ ...base, date: TODAY })).toBeNull();
    });
    it('rejects past dates', () => {
        expect(validateBooking({ ...base, date: '2026-12-12' })).toMatch(/past/);
    });
    it('rejects a duplicate active slot for the same doctor', () => {
        const existing = [appt({ date: '2026-12-14', time: '10:00', status: 'CONFIRMED' })];
        expect(validateBooking({ ...base, existing })).toMatch(/already booked/);
    });
    it('allows rebooking a cancelled slot', () => {
        const existing = [appt({ date: '2026-12-14', time: '10:00', status: 'CANCELLED' })];
        expect(validateBooking({ ...base, existing })).toBeNull();
    });
    it('allows the same slot with a different doctor', () => {
        const existing = [appt({ doctorId: 'd2', date: '2026-12-14', time: '10:00' })];
        expect(validateBooking({ ...base, existing })).toBeNull();
    });
    it('rejects missing reason, doctor, date, and unknown slot', () => {
        expect(validateBooking({ ...base, reason: '  ' })).toMatch(/reason/);
        expect(validateBooking({ ...base, doctorId: '' })).toMatch(/doctor/);
        expect(validateBooking({ ...base, date: '' })).toMatch(/date/);
        expect(validateBooking({ ...base, time: '23:59' })).toMatch(/time slots/);
    });
});
describe('appointment status transitions', () => {
    it('allows the normal lifecycle', () => {
        expect(canTransition('PENDING', 'CONFIRMED')).toBe(true);
        expect(canTransition('PENDING', 'REJECTED')).toBe(true);
        expect(canTransition('CONFIRMED', 'COMPLETED')).toBe(true);
        expect(canTransition('CONFIRMED', 'CANCELLED')).toBe(true);
    });
    it('blocks leaving terminal states', () => {
        expect(canTransition('COMPLETED', 'CANCELLED')).toBe(false);
        expect(canTransition('CANCELLED', 'CONFIRMED')).toBe(false);
        expect(canTransition('REJECTED', 'PENDING')).toBe(false);
    });
    it('patients may only cancel', () => {
        expect(allowedTransitions('PENDING', 'PATIENT')).toEqual(['CANCELLED']);
        expect(allowedTransitions('CONFIRMED', 'PATIENT')).toEqual(['CANCELLED']);
        expect(allowedTransitions('COMPLETED', 'PATIENT')).toEqual([]);
    });
    it('doctors and admins get full transitions', () => {
        expect(allowedTransitions('PENDING', 'DOCTOR')).toContain('CONFIRMED');
        expect(allowedTransitions('PENDING', 'ADMIN')).toContain('REJECTED');
    });
});
describe('canCancel', () => {
    it('allows cancelling upcoming active appointments', () => {
        expect(canCancel(appt({ status: 'PENDING', date: TODAY }), TODAY)).toBe(true);
        expect(canCancel(appt({ status: 'CONFIRMED', date: '2026-12-20' }), TODAY)).toBe(true);
    });
    it('blocks cancelling past or finished appointments', () => {
        expect(canCancel(appt({ status: 'PENDING', date: '2026-12-01' }), TODAY)).toBe(false);
        expect(canCancel(appt({ status: 'COMPLETED', date: TODAY }), TODAY)).toBe(false);
        expect(canCancel(appt({ status: 'CANCELLED', date: TODAY }), TODAY)).toBe(false);
    });
});
describe('computeRevenue — only PAID counts', () => {
    const pay = (status, amount) => ({
        paymentId: 'x',
        appointmentId: 'a',
        patientId: 'p',
        amount,
        status,
        method: '',
        transactionReference: '',
        paidAt: null,
        createdAt: '',
    });
    it('sums each bucket separately', () => {
        const summary = computeRevenue([
            pay('PAID', 800),
            pay('PAID', 600),
            pay('PENDING', 500),
            pay('FAILED', 450),
            pay('REFUNDED', 800),
        ]);
        expect(summary.collected).toBe(1400);
        expect(summary.pending).toBe(500);
        expect(summary.failed).toBe(450);
        expect(summary.refunded).toBe(800);
        expect(summary.paidCount).toBe(2);
    });
    it('handles no payments', () => {
        expect(computeRevenue([]).collected).toBe(0);
    });
});
describe('donor directory rules', () => {
    const donor = (partial) => ({
        donorId: 'dn1',
        userId: 'u1',
        donorName: 'Donor One',
        bloodGroup: 'O+',
        phone: '9000000000',
        city: 'Bengaluru',
        isAvailable: true,
        contactConsent: true,
        createdAt: '',
        ...partial,
    });
    const donors = [
        donor({ donorId: '1', bloodGroup: 'O+', city: 'Bengaluru', isAvailable: true }),
        donor({ donorId: '2', bloodGroup: 'A+', city: 'Mysuru', isAvailable: true }),
        donor({ donorId: '3', bloodGroup: 'O+', city: 'Bengaluru', isAvailable: false }),
    ];
    it('filters by blood group', () => {
        expect(filterDonors(donors, { bloodGroup: 'O+' })).toHaveLength(2);
    });
    it('filters by city (case-insensitive substring)', () => {
        expect(filterDonors(donors, { city: 'bengal' })).toHaveLength(2);
    });
    it('filters by availability', () => {
        expect(filterDonors(donors, { availableOnly: true })).toHaveLength(2);
        expect(filterDonors(donors, { bloodGroup: 'O+', availableOnly: true })).toHaveLength(1);
    });
    it('phone visible only with consent, to self, or to admin', () => {
        const hidden = donor({ contactConsent: false, userId: 'owner' });
        expect(visibleDonorPhone(hidden, { userId: 'someone', role: 'PATIENT' })).toBeNull();
        expect(visibleDonorPhone(hidden, { userId: null, role: null })).toBeNull();
        expect(visibleDonorPhone(hidden, { userId: 'owner', role: 'PATIENT' })).toBe('9000000000');
        expect(visibleDonorPhone(hidden, { userId: 'boss', role: 'ADMIN' })).toBe('9000000000');
        const consented = donor({ contactConsent: true });
        expect(visibleDonorPhone(consented, { userId: 'someone', role: 'PATIENT' })).toBe('9000000000');
    });
});
describe('dashboard statistics are computed from data', () => {
    const appointments = [
        appt({ status: 'CONFIRMED', date: TODAY }),
        appt({ status: 'PENDING', date: '2026-12-15' }),
        appt({ status: 'COMPLETED', date: '2026-12-01' }),
        appt({ status: 'CANCELLED', date: '2026-12-02' }),
        appt({ status: 'PENDING', date: '2026-12-01' }),
    ];
    it('patient stats', () => {
        expect(patientStats(appointments, TODAY)).toEqual({
            total: 5,
            upcoming: 2,
            completed: 1,
            cancelled: 1,
        });
    });
    it('doctor stats', () => {
        expect(doctorStats(appointments, TODAY)).toEqual({
            today: 1,
            total: 5,
            completed: 1,
            pending: 2,
        });
    });
});
describe('misc helpers', () => {
    it('role home paths', () => {
        expect(roleHomePath('PATIENT')).toBe('/patient');
        expect(roleHomePath('DOCTOR')).toBe('/doctor');
        expect(roleHomePath('ADMIN')).toBe('/admin');
    });
    it('password problems', () => {
        expect(passwordProblems('Secret123')).toEqual([]);
        expect(passwordProblems('short')).toContain('at least 8 characters');
        expect(passwordProblems('onlyletters')).toContain('a number');
        expect(passwordProblems('12345678')).toContain('a letter');
    });
    it('formatting', () => {
        expect(formatMoney(1500)).toBe('₹1,500');
        expect(formatTime('09:30')).toBe('9:30 AM');
        expect(formatTime('14:00')).toBe('2:00 PM');
        expect(formatTime('00:15')).toBe('12:15 AM');
    });
});
