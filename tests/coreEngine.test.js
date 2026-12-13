import { describe, expect, it } from 'vitest';
import {
  aggregateStatsFallback,
  canDonateFallback,
  compatibleGroupsFallback,
  generateSlotsFallback,
  rankDonorsFallback,
  validateBookingFallback,
  validateInputFallback,
  validateTransitionFallback,
} from '../src/services/coreEngine.js';

/**
 * These tests cover the pure-JavaScript fallback of the Rust core engine.
 * The Rust crate has the same cases in `cargo test` (37 tests), so both
 * implementations are pinned to identical behaviour.
 */

describe('coreEngine fallback — slots', () => {
  const base = {
    start: '09:00',
    end: '12:00',
    slotMinutes: 30,
    booked: [],
    date: '2026-12-14',
    today: '2026-12-13',
  };

  it('generates half-hour slots', () => {
    const { slots, availableCount } = generateSlotsFallback(base);
    expect(slots).toHaveLength(6);
    expect(slots[0].time).toBe('09:00');
    expect(availableCount).toBe(6);
  });

  it('marks booked, break and past slots unavailable', () => {
    const booked = generateSlotsFallback({ ...base, booked: ['10:00'] });
    expect(booked.slots.find((s) => s.time === '10:00')).toMatchObject({
      available: false,
      reason: 'booked',
    });
    const withBreak = generateSlotsFallback({ ...base, breakStart: '10:00', breakEnd: '11:00' });
    expect(withBreak.slots.filter((s) => !s.available).map((s) => s.time)).toEqual([
      '10:00',
      '10:30',
    ]);
    const past = generateSlotsFallback({ ...base, date: '2026-12-12' });
    expect(past.availableCount).toBe(0);
  });

  it('validates bookings with structured error codes', () => {
    const booking = {
      doctorId: 'd1',
      date: '2026-12-14',
      time: '10:00',
      reason: 'Fever',
      slotTimes: ['09:00', '10:00'],
      existing: [],
      today: '2026-12-13',
    };
    expect(validateBookingFallback(booking).ok).toBe(true);
    expect(validateBookingFallback({ ...booking, date: '2026-12-12' }).errorCode).toBe(
      'PAST_DATE',
    );
    expect(
      validateBookingFallback({
        ...booking,
        existing: [{ doctorId: 'd1', date: '2026-12-14', time: '10:00', status: 'CONFIRMED' }],
      }).errorCode,
    ).toBe('SLOT_TAKEN');
    expect(
      validateBookingFallback({
        ...booking,
        existing: [{ doctorId: 'd1', date: '2026-12-14', time: '10:00', status: 'CANCELLED' }],
      }).ok,
    ).toBe(true);
  });
});

describe('coreEngine fallback — blood donors', () => {
  it('O- is universal donor, AB+ universal recipient', () => {
    for (const group of ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']) {
      expect(canDonateFallback('O-', group)).toBe(true);
      expect(canDonateFallback(group, 'AB+')).toBe(true);
    }
    expect(canDonateFallback('O+', 'O-')).toBe(false);
    expect(canDonateFallback('A-', 'B-')).toBe(false);
  });

  it('compatible groups list exact first', () => {
    expect(compatibleGroupsFallback('O-')).toEqual(['O-']);
    expect(compatibleGroupsFallback('A+')[0]).toBe('A+');
    expect(compatibleGroupsFallback('A+')).toHaveLength(4);
  });

  it('ranks exact, available, same-city donors first', () => {
    const donor = (donorId, donorName, bloodGroup, city, isAvailable) => ({
      donorId,
      donorName,
      bloodGroup,
      city,
      isAvailable,
      contactConsent: true,
    });
    const { ranked } = rankDonorsFallback({
      neededGroup: 'A+',
      city: 'Bengaluru',
      donors: [
        donor('1', 'Compatible Far', 'O+', 'Mysuru', true),
        donor('2', 'Exact Far', 'A+', 'Mysuru', true),
        donor('3', 'Exact Near', 'A+', 'Bengaluru', true),
        donor('4', 'Exact Near Unavailable', 'A+', 'Bengaluru', false),
        donor('5', 'Incompatible', 'B+', 'Bengaluru', true),
      ],
    });
    expect(ranked.map((r) => r.donorId)).toEqual(['3', '2', '4', '1']);
    expect(ranked[0].matchType).toBe('exact');
    expect(ranked[3].matchType).toBe('compatible');
  });
});

describe('coreEngine fallback — stats', () => {
  it('only PAID counts as collected revenue', () => {
    const stats = aggregateStatsFallback({
      payments: [
        { status: 'PAID', amount: 800, doctorName: 'Dr. Rao', paidAt: '2026-11-20', createdAt: '' },
        { status: 'PAID', amount: 600, doctorName: 'Dr. Shetty', paidAt: '2026-12-02', createdAt: '' },
        { status: 'PENDING', amount: 500, doctorName: 'Dr. Rao', paidAt: null, createdAt: '' },
        { status: 'FAILED', amount: 450, doctorName: '', paidAt: null, createdAt: '' },
        { status: 'REFUNDED', amount: 800, doctorName: '', paidAt: null, createdAt: '' },
      ],
      appointments: [
        { status: 'CONFIRMED', date: '2026-12-13' },
        { status: 'PENDING', date: '2026-12-15' },
        { status: 'COMPLETED', date: '2026-12-01' },
      ],
      today: '2026-12-13',
    });
    expect(stats.revenue.collected).toBe(1400);
    expect(stats.revenue.pending).toBe(500);
    expect(stats.revenue.paidCount).toBe(2);
    expect(stats.appointments.today).toBe(1);
    expect(stats.appointments.upcoming).toBe(2);
    expect(stats.revenueByDoctor[0]).toMatchObject({ key: 'Dr. Rao', collected: 800, pending: 500 });
    expect(stats.revenueByMonth.map((m) => m.key)).toEqual(['2026-11', '2026-12']);
  });
});

describe('coreEngine fallback — transitions and input', () => {
  it('patients may only cancel', () => {
    expect(validateTransitionFallback({ from: 'PENDING', to: 'CANCELLED', actor: 'PATIENT' }).allowed).toBe(true);
    expect(validateTransitionFallback({ from: 'PENDING', to: 'CONFIRMED', actor: 'PATIENT' }).allowed).toBe(false);
    expect(validateTransitionFallback({ from: 'PENDING', to: 'CONFIRMED', actor: 'DOCTOR' }).allowed).toBe(true);
    expect(validateTransitionFallback({ from: 'COMPLETED', to: 'CANCELLED', actor: 'ADMIN' }).allowed).toBe(false);
  });

  it('validates email, password and phone', () => {
    const result = validateInputFallback({
      email: 'patient@gmail.com',
      password: 'Secret123',
      phone: '+91 98123 45678',
    });
    expect(result.emailValid).toBe(true);
    expect(result.passwordProblems).toEqual([]);
    expect(result.phoneValid).toBe(true);
    expect(validateInputFallback({ email: 'bad' }).emailValid).toBe(false);
    expect(validateInputFallback({ password: 'short' }).passwordProblems).toContain(
      'at least 8 characters',
    );
  });
});
