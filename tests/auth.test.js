import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDataService } from '../src/lib/localService';
import { hashPassword, sha256Hex } from '../src/lib/sha256';
describe('sha256', () => {
    it('matches the FIPS test vector for "abc"', () => {
        expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    });
    it('matches the empty-string vector', () => {
        expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    });
    it('salted hash differs by salt and is stable', () => {
        expect(hashPassword('salt-a', 'Password1')).toBe(hashPassword('salt-a', 'Password1'));
        expect(hashPassword('salt-a', 'Password1')).not.toBe(hashPassword('salt-b', 'Password1'));
    });
});
describe('local auth — register, then sign in with same email + password', () => {
    let service;
    beforeEach(() => {
        localStorage.clear();
        service = new LocalDataService();
    });
    it('registers a patient and signs them in immediately', async () => {
        const { profile } = await service.register({
            fullName: 'Test Patient',
            email: 'test.patient@example.com',
            password: 'Secret123',
            phone: '9812345678',
            role: 'PATIENT',
        });
        expect(profile?.role).toBe('PATIENT');
        expect(profile?.email).toBe('test.patient@example.com');
        const session = await service.getSessionProfile();
        expect(session?.id).toBe(profile?.id);
    });
    it('signs in later with the same Gmail and password (persisted account)', async () => {
        await service.register({
            fullName: 'Returning User',
            email: 'returning@gmail.com',
            password: 'MyPass123',
            phone: '9812345678',
            role: 'PATIENT',
        });
        await service.logout();
        expect(await service.getSessionProfile()).toBeNull();
        // A brand-new service instance reads the persisted store, like a reload.
        const reloaded = new LocalDataService();
        const profile = await reloaded.login('returning@gmail.com', 'MyPass123');
        expect(profile.fullName).toBe('Returning User');
        expect((await reloaded.getSessionProfile())?.email).toBe('returning@gmail.com');
    });
    it('session persists across service instances without re-login', async () => {
        await service.login('patient@mediconnect.demo', 'Patient@9480');
        const reloaded = new LocalDataService();
        expect((await reloaded.getSessionProfile())?.email).toBe('patient@mediconnect.demo');
    });
    it('rejects a wrong password', async () => {
        await expect(service.login('patient@mediconnect.demo', 'WrongPass1')).rejects.toThrow('Wrong email or password.');
    });
    it('rejects an unknown email with the same message', async () => {
        await expect(service.login('nobody@example.com', 'Whatever1')).rejects.toThrow('Wrong email or password.');
    });
    it('rejects duplicate email registration (case-insensitive)', async () => {
        await service.register({
            fullName: 'First',
            email: 'dup@example.com',
            password: 'Secret123',
            phone: '9000000000',
            role: 'PATIENT',
        });
        await service.logout();
        await expect(service.register({
            fullName: 'Second',
            email: 'DUP@example.com',
            password: 'Secret123',
            phone: '9000000001',
            role: 'PATIENT',
        })).rejects.toThrow(/already exists/);
    });
    it('rejects weak passwords and invalid emails', async () => {
        await expect(service.register({
            fullName: 'Weak',
            email: 'weak@example.com',
            password: 'short',
            phone: '9000000000',
            role: 'PATIENT',
        })).rejects.toThrow(/Password needs/);
        await expect(service.register({
            fullName: 'Bad Email',
            email: 'not-an-email',
            password: 'Secret123',
            phone: '9000000000',
            role: 'PATIENT',
        })).rejects.toThrow(/valid email/);
    });
    it('never stores the plaintext password', async () => {
        await service.register({
            fullName: 'Private',
            email: 'private@example.com',
            password: 'TopSecret99',
            phone: '9000000000',
            role: 'PATIENT',
        });
        const raw = localStorage.getItem('mediconnect.local.v1') ?? '';
        expect(raw).not.toContain('TopSecret99');
        expect(raw).not.toContain('Admin@9480');
        expect(raw).not.toContain('Patient@9480');
    });
    it('demo accounts sign in with their documented passwords and roles', async () => {
        expect((await service.login('admin@mediconnect.demo', 'Admin@9480')).role).toBe('ADMIN');
        await service.logout();
        expect((await service.login('doctor@mediconnect.demo', 'Doctor@9480')).role).toBe('DOCTOR');
        await service.logout();
        expect((await service.login('patient@mediconnect.demo', 'Patient@9480')).role).toBe('PATIENT');
    });
    it('doctor registration creates a linked doctor profile', async () => {
        const { profile } = await service.register({
            fullName: 'Dr. New Doctor',
            email: 'new.doctor@example.com',
            password: 'Doctor123',
            phone: '9811111111',
            role: 'DOCTOR',
            doctor: {
                specialization: 'Neurology',
                qualification: 'MBBS, DM',
                experience: 5,
                consultationFee: 900,
            },
        });
        const doctor = await service.getDoctorByUserId(profile.id);
        expect(doctor?.specialization).toBe('Neurology');
        expect(doctor?.consultationFee).toBe(900);
        const bookable = await service.listDoctors({ activeOnly: true });
        expect(bookable.some((d) => d.doctorId === doctor?.doctorId)).toBe(true);
    });
    it('deactivated accounts cannot sign in and lose their session', async () => {
        const patient = await service.login('patient@mediconnect.demo', 'Patient@9480');
        await service.logout();
        await service.login('admin@mediconnect.demo', 'Admin@9480');
        await service.adminUpdateProfile(patient.id, { isActive: false });
        await service.logout();
        await expect(service.login('patient@mediconnect.demo', 'Patient@9480')).rejects.toThrow(/deactivated/);
    });
    it('forgot password in demo mode explains itself honestly', async () => {
        const message = await service.requestPasswordReset('patient@mediconnect.demo');
        expect(message).toMatch(/Supabase/);
    });
});
