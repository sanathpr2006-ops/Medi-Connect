import { beforeEach, describe, expect, it } from 'vitest';
import { addDaysISO, computeRevenue, todayISO } from '../src/lib/domain';
import { LocalDataService } from '../src/lib/localService';
describe('local data flows (seeded demo store)', () => {
    let service;
    beforeEach(() => {
        localStorage.clear();
        service = new LocalDataService();
    });
    it('seeds bookable doctors and hides unavailable ones from booking list', async () => {
        const all = await service.listDoctors();
        const bookable = await service.listDoctors({ activeOnly: true });
        expect(all.length).toBeGreaterThanOrEqual(5);
        expect(bookable.length).toBeLessThan(all.length);
        expect(bookable.every((d) => d.isAvailable && d.isActive)).toBe(true);
    });
    it('booking creates a PENDING appointment and a PENDING payment for the fee', async () => {
        const patient = await service.login('patient@mediconnect.demo', 'Patient@9480');
        const [doctor] = await service.listDoctors({ activeOnly: true });
        const { appointment, payment } = await service.bookAppointment({
            patientId: patient.id,
            doctorId: doctor.doctorId,
            date: addDaysISO(todayISO(), 3),
            time: '09:00',
            reason: 'General check-up',
        });
        expect(appointment.status).toBe('PENDING');
        expect(appointment.doctorName).toBe(doctor.fullName);
        expect(payment.status).toBe('PENDING');
        expect(payment.amount).toBe(doctor.consultationFee);
        expect(payment.appointmentId).toBe(appointment.appointmentId);
    });
    it('duplicate slot booking is rejected; cancelled slot can be rebooked', async () => {
        const patient = await service.login('patient@mediconnect.demo', 'Patient@9480');
        const [doctor] = await service.listDoctors({ activeOnly: true });
        const date = addDaysISO(todayISO(), 4);
        const { appointment } = await service.bookAppointment({
            patientId: patient.id,
            doctorId: doctor.doctorId,
            date,
            time: '09:30',
            reason: 'First',
        });
        await expect(service.bookAppointment({
            patientId: patient.id,
            doctorId: doctor.doctorId,
            date,
            time: '09:30',
            reason: 'Second',
        })).rejects.toThrow(/already booked/);
        await service.updateAppointmentStatus(appointment.appointmentId, 'CANCELLED');
        const rebooked = await service.bookAppointment({
            patientId: patient.id,
            doctorId: doctor.doctorId,
            date,
            time: '09:30',
            reason: 'Rebooked',
        });
        expect(rebooked.appointment.status).toBe('PENDING');
    });
    it('past-date booking is rejected', async () => {
        const patient = await service.login('patient@mediconnect.demo', 'Patient@9480');
        const [doctor] = await service.listDoctors({ activeOnly: true });
        await expect(service.bookAppointment({
            patientId: patient.id,
            doctorId: doctor.doctorId,
            date: addDaysISO(todayISO(), -1),
            time: '09:00',
            reason: 'Too late',
        })).rejects.toThrow(/past/);
    });
    it('doctor confirms then completes; invalid transitions are rejected', async () => {
        const doctorProfile = await service.login('doctor@mediconnect.demo', 'Doctor@9480');
        const doctor = await service.getDoctorByUserId(doctorProfile.id);
        const pending = (await service.listAppointments({ doctorId: doctor.doctorId })).find((a) => a.status === 'PENDING');
        expect(pending).toBeTruthy();
        const confirmed = await service.updateAppointmentStatus(pending.appointmentId, 'CONFIRMED');
        expect(confirmed.status).toBe('CONFIRMED');
        const completed = await service.updateAppointmentStatus(pending.appointmentId, 'COMPLETED');
        expect(completed.status).toBe('COMPLETED');
        await expect(service.updateAppointmentStatus(pending.appointmentId, 'CANCELLED')).rejects.toThrow(/cannot become/);
    });
    it('doctor creates a medical record the patient can read', async () => {
        const doctorProfile = await service.login('doctor@mediconnect.demo', 'Doctor@9480');
        const doctor = await service.getDoctorByUserId(doctorProfile.id);
        const patients = await service.patientsForDoctor(doctor.doctorId);
        expect(patients.length).toBeGreaterThan(0);
        const record = await service.createRecord({
            patientId: patients[0].profile.id,
            doctorId: doctor.doctorId,
            appointmentId: null,
            diagnosis: 'Mild viral fever',
            prescription: 'Paracetamol 500mg twice daily',
            notes: 'Rest and fluids',
        });
        expect(record.diagnosis).toBe('Mild viral fever');
        const patientRecords = await service.listRecords({ patientId: patients[0].profile.id });
        expect(patientRecords.some((r) => r.recordId === record.recordId)).toBe(true);
    });
    it('donor directory hides phone without consent; admin sees it', async () => {
        await service.login('patient@mediconnect.demo', 'Patient@9480');
        const directory = await service.listDonors();
        const hidden = directory.find((d) => !d.contactConsent);
        expect(hidden).toBeTruthy();
        expect(hidden.phone).toBeNull();
        const consented = directory.find((d) => d.contactConsent);
        expect(consented.phone).toBeTruthy();
        await service.logout();
        await service.login('admin@mediconnect.demo', 'Admin@9480');
        const adminList = await service.listDonorsAdmin();
        expect(adminList.every((d) => d.phone)).toBe(true);
    });
    it('donor registration, update, duplicate guard, and removal', async () => {
        const patient = await service.login('patient@mediconnect.demo', 'Patient@9480');
        const donor = await service.saveDonor(patient.id, {
            donorName: 'Rahul Verma',
            bloodGroup: 'B-',
            phone: '9000000003',
            city: 'Chikkamagaluru',
            isAvailable: true,
            contactConsent: true,
        });
        expect((await service.getOwnDonor(patient.id))?.donorId).toBe(donor.donorId);
        await expect(service.saveDonor(patient.id, {
            donorName: 'Rahul Verma',
            bloodGroup: 'B-',
            phone: '9000000003',
            city: 'Chikkamagaluru',
            isAvailable: true,
            contactConsent: true,
        })).rejects.toThrow(/already have/);
        const updated = await service.saveDonor(patient.id, { ...donor, phone: donor.phone, city: 'Hassan', isAvailable: false }, donor.donorId);
        expect(updated.city).toBe('Hassan');
        await service.deleteDonor(donor.donorId);
        expect(await service.getOwnDonor(patient.id)).toBeNull();
    });
    it('admin payment record update changes revenue (PAID only)', async () => {
        await service.login('admin@mediconnect.demo', 'Admin@9480');
        const before = computeRevenue(await service.listPayments());
        const pending = (await service.listPayments({ status: 'PENDING' }))[0];
        expect(pending).toBeTruthy();
        await service.updatePayment(pending.paymentId, {
            status: 'PAID',
            method: 'Cash (recorded manually)',
            transactionReference: 'RCPT-001',
        });
        const after = computeRevenue(await service.listPayments());
        expect(after.collected).toBe(before.collected + pending.amount);
        expect(after.pending).toBe(before.pending - pending.amount);
    });
    it('admin creates a doctor with login; doctor signs in with same credentials', async () => {
        await service.login('admin@mediconnect.demo', 'Admin@9480');
        const { doctor } = await service.adminCreateDoctor({
            fullName: 'Dr. Added By Admin',
            email: 'added.doctor@example.com',
            phone: '9822222222',
            specialization: 'ENT',
            qualification: 'MBBS, MS (ENT)',
            experience: 4,
            consultationFee: 400,
            isAvailable: true,
            password: 'TempPass123',
        });
        expect(doctor.userId).toBeTruthy();
        await service.logout();
        const profile = await service.login('added.doctor@example.com', 'TempPass123');
        expect(profile.role).toBe('DOCTOR');
        expect((await service.getDoctorByUserId(profile.id))?.doctorId).toBe(doctor.doctorId);
    });
    it('settings round-trip including slot times', async () => {
        await service.login('admin@mediconnect.demo', 'Admin@9480');
        const settings = await service.getSettings();
        expect(settings.slotTimes.length).toBeGreaterThan(0);
        await service.updateSettings({ contactEmail: 'care@mediconnect.example' });
        expect((await service.getSettings()).contactEmail).toBe('care@mediconnect.example');
    });
    it('contact messages are stored for the admin', async () => {
        await service.sendContactMessage({
            name: 'Visitor',
            email: 'visitor@example.com',
            subject: 'Question',
            message: 'How do I book?',
        });
        const messages = await service.listContactMessages();
        expect(messages).toHaveLength(1);
        expect(messages[0].subject).toBe('Question');
    });
});
