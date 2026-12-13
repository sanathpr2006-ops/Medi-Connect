import { addDaysISO, canTransition, DEFAULT_SLOT_TIMES, filterDonors, isValidEmail, passwordProblems, todayISO, validateBooking, visibleDonorPhone, } from './domain.js';
import { hashPassword, newId, randomSalt } from './sha256.js';
const STORAGE_KEY = 'mediconnect.local.v1';
function publicProfile(p) {
    const { salt: _salt, passwordHash: _hash, ...rest } = p;
    return rest;
}
function makeAccount(fullName, email, phone, role, password) {
    const salt = randomSalt();
    return {
        id: newId(),
        fullName,
        email: email.toLowerCase(),
        phone,
        role,
        isActive: true,
        createdAt: new Date().toISOString(),
        salt,
        passwordHash: hashPassword(salt, password),
    };
}
function seedStore() {
    const today = todayISO();
    const now = new Date().toISOString();
    const admin = makeAccount('MediConnect Admin', 'admin@mediconnect.demo', '9000000001', 'ADMIN', 'Admin@9480');
    const doctorUser = makeAccount('Dr. Ananya Rao', 'doctor@mediconnect.demo', '9000000002', 'DOCTOR', 'Doctor@9480');
    const patientUser = makeAccount('Rahul Verma', 'patient@mediconnect.demo', '9000000003', 'PATIENT', 'Patient@9480');
    const patient2 = makeAccount('Priya Nair', 'priya@example.com', '9000000004', 'PATIENT', 'Patient@9480');
    const patient3 = makeAccount('Arun Kumar', 'arun@example.com', '9000000005', 'PATIENT', 'Patient@9480');
    const doctorDefs = [
        {
            userId: doctorUser.id,
            fullName: 'Dr. Ananya Rao',
            email: 'doctor@mediconnect.demo',
            specialization: 'Cardiology',
            qualification: 'MBBS, MD (Cardiology)',
            experience: 12,
            phone: '9000000002',
            consultationFee: 800,
            isAvailable: true,
        },
        {
            userId: null,
            fullName: 'Dr. Vikram Shetty',
            email: 'vikram.shetty@mediconnect.demo',
            specialization: 'Orthopedics',
            qualification: 'MBBS, MS (Orthopedics)',
            experience: 9,
            phone: '9000000012',
            consultationFee: 600,
            isAvailable: true,
        },
        {
            userId: null,
            fullName: 'Dr. Meera Joshi',
            email: 'meera.joshi@mediconnect.demo',
            specialization: 'Pediatrics',
            qualification: 'MBBS, MD (Pediatrics)',
            experience: 7,
            phone: '9000000013',
            consultationFee: 500,
            isAvailable: true,
        },
        {
            userId: null,
            fullName: 'Dr. Karthik Menon',
            email: 'karthik.menon@mediconnect.demo',
            specialization: 'Dermatology',
            qualification: 'MBBS, MD (Dermatology)',
            experience: 6,
            phone: '9000000014',
            consultationFee: 550,
            isAvailable: true,
        },
        {
            userId: null,
            fullName: 'Dr. Sara Thomas',
            email: 'sara.thomas@mediconnect.demo',
            specialization: 'General Medicine',
            qualification: 'MBBS, MD (Internal Medicine)',
            experience: 10,
            phone: '9000000015',
            consultationFee: 450,
            isAvailable: false,
        },
    ];
    const doctors = doctorDefs.map((d) => ({
        ...d,
        doctorId: newId(),
        isActive: true,
        createdAt: now,
    }));
    const [cardio, ortho, peds] = doctors;
    const appt = (patientId, doctorId, date, time, reason, status) => ({
        appointmentId: newId(),
        patientId,
        doctorId,
        date,
        time,
        reason,
        status,
        createdAt: now,
        updatedAt: now,
    });
    const appointments = [
        appt(patientUser.id, cardio.doctorId, today, '10:00', 'Chest discomfort on exertion', 'CONFIRMED'),
        appt(patient2.id, cardio.doctorId, today, '11:00', 'Annual heart check-up', 'PENDING'),
        appt(patientUser.id, ortho.doctorId, addDaysISO(today, 2), '09:30', 'Knee pain after running', 'PENDING'),
        appt(patient3.id, peds.doctorId, addDaysISO(today, 1), '14:00', 'Fever and cough (child)', 'CONFIRMED'),
        appt(patientUser.id, cardio.doctorId, addDaysISO(today, -14), '10:30', 'Blood pressure review', 'COMPLETED'),
        appt(patient2.id, ortho.doctorId, addDaysISO(today, -7), '15:00', 'Back pain', 'COMPLETED'),
        appt(patient3.id, cardio.doctorId, addDaysISO(today, -3), '09:00', 'Palpitations', 'CANCELLED'),
    ];
    const completedForPatient = appointments[4];
    const records = [
        {
            recordId: newId(),
            patientId: patientUser.id,
            doctorId: cardio.doctorId,
            appointmentId: completedForPatient.appointmentId,
            diagnosis: 'Stage 1 hypertension, otherwise stable.',
            prescription: 'Amlodipine 5mg once daily for 30 days.',
            notes: 'Low-salt diet, 30 minutes walking daily. Review in 4 weeks.',
            recordDate: addDaysISO(today, -14),
            createdAt: now,
        },
        {
            recordId: newId(),
            patientId: patient2.id,
            doctorId: ortho.doctorId,
            appointmentId: appointments[5].appointmentId,
            diagnosis: 'Mechanical lower back pain.',
            prescription: 'Physiotherapy twice a week; paracetamol as needed.',
            notes: 'Avoid heavy lifting for two weeks.',
            recordDate: addDaysISO(today, -7),
            createdAt: now,
        },
    ];
    const donors = [
        { donorId: newId(), userId: patient2.id, donorName: 'Priya Nair', bloodGroup: 'O+', phone: '9000000004', city: 'Bengaluru', isAvailable: true, contactConsent: true, createdAt: now },
        { donorId: newId(), userId: null, donorName: 'Imran Sheikh', bloodGroup: 'B+', phone: '9000000021', city: 'Mangaluru', isAvailable: true, contactConsent: true, createdAt: now },
        { donorId: newId(), userId: null, donorName: 'Divya Prasad', bloodGroup: 'A+', phone: '9000000022', city: 'Bengaluru', isAvailable: false, contactConsent: false, createdAt: now },
        { donorId: newId(), userId: null, donorName: 'Nikhil Rao', bloodGroup: 'AB-', phone: '9000000023', city: 'Mysuru', isAvailable: true, contactConsent: true, createdAt: now },
        { donorId: newId(), userId: null, donorName: 'Farah Khan', bloodGroup: 'O-', phone: '9000000024', city: 'Bengaluru', isAvailable: true, contactConsent: false, createdAt: now },
    ];
    const feeFor = (doctorId) => doctors.find((d) => d.doctorId === doctorId)?.consultationFee ?? 0;
    const payments = appointments.map((a) => ({
        paymentId: newId(),
        appointmentId: a.appointmentId,
        patientId: a.patientId,
        amount: feeFor(a.doctorId),
        status: a.status === 'COMPLETED'
            ? 'PAID'
            : a.status === 'CANCELLED'
                ? 'REFUNDED'
                : a.status === 'CONFIRMED'
                    ? 'PAID'
                    : 'PENDING',
        method: a.status === 'COMPLETED' || a.status === 'CONFIRMED' ? 'UPI (recorded manually)' : '',
        transactionReference: a.status === 'COMPLETED' || a.status === 'CONFIRMED'
            ? `DEMO-${a.appointmentId.slice(0, 8).toUpperCase()}`
            : '',
        paidAt: a.status === 'COMPLETED' || a.status === 'CONFIRMED' ? now : null,
        createdAt: now,
    }));
    return {
        version: 2,
        profiles: [admin, doctorUser, patientUser, patient2, patient3],
        doctors,
        appointments,
        records,
        donors,
        payments,
        settings: {
            appName: 'MediConnect',
            contactEmail: 'support@mediconnect.example',
            contactPhone: '+91 90000 00000',
            address: 'MediConnect, Karnataka, India',
            slotTimes: [...DEFAULT_SLOT_TIMES],
        },
        contactMessages: [],
        sessionUserId: null,
    };
}
export class LocalDataService {
    mode = 'local';
    store;
    constructor() {
        this.store = this.load();
    }
    load() {
        try {
            const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.version === 2)
                    return parsed;
                if (parsed.version === 1) {
                    // Demo passwords changed (Admin@9480 / Doctor@9480 /
                    // Patient@9480): refresh the seeded demo accounts in
                    // place so the new passwords work in browsers that
                    // already stored the old seed. Registered accounts
                    // and all other data are untouched.
                    const demoPasswords = {
                        'admin@mediconnect.demo': 'Admin@9480',
                        'doctor@mediconnect.demo': 'Doctor@9480',
                        'patient@mediconnect.demo': 'Patient@9480',
                        'priya@example.com': 'Patient@9480',
                        'arun@example.com': 'Patient@9480',
                    };
                    for (const profile of parsed.profiles ?? []) {
                        const password = demoPasswords[profile.email];
                        if (password) {
                            profile.salt = randomSalt();
                            profile.passwordHash = hashPassword(profile.salt, password);
                        }
                    }
                    parsed.version = 2;
                    this.persist(parsed);
                    return parsed;
                }
            }
        }
        catch {
            // Corrupt or unavailable storage: fall through to a fresh seed.
        }
        const seeded = seedStore();
        this.persist(seeded);
        return seeded;
    }
    persist(store = this.store) {
        try {
            globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(store));
        }
        catch {
            // Storage full/blocked: keep working in memory for this session.
        }
    }
    save() {
        this.persist();
    }
    sessionProfile() {
        if (!this.store.sessionUserId)
            return null;
        return this.store.profiles.find((p) => p.id === this.store.sessionUserId) ?? null;
    }
    appointmentView(a) {
        const patient = this.store.profiles.find((p) => p.id === a.patientId);
        const doctor = this.store.doctors.find((d) => d.doctorId === a.doctorId);
        return {
            ...a,
            patientName: patient?.fullName ?? 'Unknown patient',
            doctorName: doctor?.fullName ?? 'Unknown doctor',
            specialization: doctor?.specialization ?? '',
        };
    }
    recordView(r) {
        const patient = this.store.profiles.find((p) => p.id === r.patientId);
        const doctor = this.store.doctors.find((d) => d.doctorId === r.doctorId);
        return {
            ...r,
            patientName: patient?.fullName ?? 'Unknown patient',
            doctorName: doctor?.fullName ?? 'Unknown doctor',
        };
    }
    paymentView(p) {
        const patient = this.store.profiles.find((x) => x.id === p.patientId);
        const appointment = this.store.appointments.find((a) => a.appointmentId === p.appointmentId);
        const doctor = appointment
            ? this.store.doctors.find((d) => d.doctorId === appointment.doctorId)
            : undefined;
        return {
            ...p,
            patientName: patient?.fullName ?? 'Unknown patient',
            doctorName: doctor?.fullName ?? 'Unknown doctor',
            appointmentDate: appointment?.date ?? '',
        };
    }
    // ---- Auth -------------------------------------------------------------
    async register(input) {
        const email = input.email.trim().toLowerCase();
        if (!input.fullName.trim())
            throw new Error('Please enter your full name.');
        if (!isValidEmail(email))
            throw new Error('Please enter a valid email address.');
        const problems = passwordProblems(input.password);
        if (problems.length > 0) {
            throw new Error(`Password needs ${problems.join(', ')}.`);
        }
        if (this.store.profiles.some((p) => p.email === email)) {
            throw new Error('An account with this email already exists. Please sign in instead.');
        }
        const account = makeAccount(input.fullName.trim(), email, input.phone.trim(), input.role, input.password);
        this.store.profiles.push(account);
        if (input.role === 'DOCTOR') {
            const existing = this.store.doctors.find((d) => d.email.toLowerCase() === email && d.userId === null);
            if (existing) {
                // An admin pre-created this doctor's directory profile; link it.
                existing.userId = account.id;
                existing.fullName = account.fullName;
                existing.phone = account.phone || existing.phone;
            }
            else {
                this.store.doctors.push({
                    doctorId: newId(),
                    userId: account.id,
                    fullName: account.fullName,
                    email,
                    specialization: input.doctor?.specialization.trim() || 'General Medicine',
                    qualification: input.doctor?.qualification.trim() || '',
                    experience: input.doctor?.experience ?? 0,
                    phone: account.phone,
                    consultationFee: input.doctor?.consultationFee ?? 0,
                    isAvailable: true,
                    isActive: true,
                    createdAt: new Date().toISOString(),
                });
            }
        }
        this.store.sessionUserId = account.id;
        this.save();
        return {
            profile: publicProfile(account),
            message: 'Account created. You are signed in — next time, sign in with the same email and password.',
        };
    }
    async login(email, password) {
        const normalized = email.trim().toLowerCase();
        const account = this.store.profiles.find((p) => p.email === normalized);
        if (!account || account.passwordHash !== hashPassword(account.salt, password)) {
            throw new Error('Wrong email or password.');
        }
        if (!account.isActive) {
            throw new Error('This account has been deactivated. Please contact the administrator.');
        }
        this.store.sessionUserId = account.id;
        this.save();
        return publicProfile(account);
    }
    async logout() {
        this.store.sessionUserId = null;
        this.save();
    }
    async getSessionProfile() {
        const account = this.sessionProfile();
        if (!account)
            return null;
        if (!account.isActive) {
            this.store.sessionUserId = null;
            this.save();
            return null;
        }
        return publicProfile(account);
    }
    async requestPasswordReset(_email) {
        return ('Password reset by email needs the Supabase backend, which is not connected in demo mode. ' +
            'In demo mode, sign in with the password you registered with, or use a demo login shown on the login page.');
    }
    async updateOwnProfile(patch) {
        const account = this.sessionProfile();
        if (!account)
            throw new Error('You are not signed in.');
        if (!patch.fullName.trim())
            throw new Error('Name cannot be empty.');
        account.fullName = patch.fullName.trim();
        account.phone = patch.phone.trim();
        const doctor = this.store.doctors.find((d) => d.userId === account.id);
        if (doctor) {
            doctor.fullName = account.fullName;
            doctor.phone = account.phone;
        }
        this.save();
        return publicProfile(account);
    }
    // ---- Doctors ----------------------------------------------------------
    async listDoctors(options) {
        const list = options?.activeOnly
            ? this.store.doctors.filter((d) => d.isActive && d.isAvailable)
            : this.store.doctors;
        return [...list].sort((a, b) => a.fullName.localeCompare(b.fullName));
    }
    async getDoctorByUserId(userId) {
        return this.store.doctors.find((d) => d.userId === userId) ?? null;
    }
    async updateDoctorProfile(doctorId, patch) {
        const doctor = this.store.doctors.find((d) => d.doctorId === doctorId);
        if (!doctor)
            throw new Error('Doctor not found.');
        Object.assign(doctor, patch);
        if (doctor.userId) {
            const account = this.store.profiles.find((p) => p.id === doctor.userId);
            if (account) {
                account.fullName = doctor.fullName;
                account.phone = doctor.phone;
            }
        }
        this.save();
        return { ...doctor };
    }
    async adminCreateDoctor(input) {
        const email = input.email.trim().toLowerCase();
        if (!isValidEmail(email))
            throw new Error('Please enter a valid doctor email.');
        if (this.store.doctors.some((d) => d.email.toLowerCase() === email)) {
            throw new Error('A doctor with this email already exists.');
        }
        let userId = null;
        let message = 'Doctor profile created.';
        const existingAccount = this.store.profiles.find((p) => p.email === email);
        if (existingAccount) {
            if (existingAccount.role !== 'DOCTOR') {
                throw new Error('That email belongs to a non-doctor account.');
            }
            userId = existingAccount.id;
            message = 'Doctor profile created and linked to the existing doctor account.';
        }
        else if (input.password) {
            const problems = passwordProblems(input.password);
            if (problems.length > 0) {
                throw new Error(`Temporary password needs ${problems.join(', ')}.`);
            }
            const account = makeAccount(input.fullName, email, input.phone, 'DOCTOR', input.password);
            this.store.profiles.push(account);
            userId = account.id;
            message = 'Doctor account and profile created. Share the temporary password with the doctor securely.';
        }
        else {
            message =
                'Doctor directory profile created. The doctor can register with this email to activate their login.';
        }
        const doctor = {
            doctorId: newId(),
            userId,
            fullName: input.fullName.trim(),
            email,
            specialization: input.specialization.trim(),
            qualification: input.qualification.trim(),
            experience: input.experience,
            phone: input.phone.trim(),
            consultationFee: input.consultationFee,
            isAvailable: input.isAvailable,
            isActive: true,
            createdAt: new Date().toISOString(),
        };
        this.store.doctors.push(doctor);
        this.save();
        return { doctor: { ...doctor }, message };
    }
    async adminSetDoctorActive(doctorId, isActive) {
        const doctor = this.store.doctors.find((d) => d.doctorId === doctorId);
        if (!doctor)
            throw new Error('Doctor not found.');
        doctor.isActive = isActive;
        if (doctor.userId) {
            const account = this.store.profiles.find((p) => p.id === doctor.userId);
            if (account)
                account.isActive = isActive;
        }
        this.save();
    }
    // ---- Appointments -----------------------------------------------------
    async listAppointments(filter = {}) {
        let list = this.store.appointments;
        if (filter.patientId)
            list = list.filter((a) => a.patientId === filter.patientId);
        if (filter.doctorId)
            list = list.filter((a) => a.doctorId === filter.doctorId);
        if (filter.status && filter.status !== 'ALL') {
            list = list.filter((a) => a.status === filter.status);
        }
        if (filter.date)
            list = list.filter((a) => a.date === filter.date);
        const views = list.map((a) => this.appointmentView(a));
        const searched = filter.search
            ? views.filter((v) => `${v.patientName} ${v.doctorName} ${v.reason} ${v.appointmentId}`
                .toLowerCase()
                .includes(filter.search.toLowerCase()))
            : views;
        return searched.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
    }
    async bookAppointment(input) {
        const doctor = this.store.doctors.find((d) => d.doctorId === input.doctorId);
        if (!doctor || !doctor.isActive || !doctor.isAvailable) {
            throw new Error('This doctor is not currently available for booking.');
        }
        const error = validateBooking({
            ...input,
            slotTimes: this.store.settings.slotTimes,
            existing: this.store.appointments,
        });
        if (error)
            throw new Error(error);
        const now = new Date().toISOString();
        const appointment = {
            appointmentId: newId(),
            patientId: input.patientId,
            doctorId: input.doctorId,
            date: input.date,
            time: input.time,
            reason: input.reason.trim(),
            status: 'PENDING',
            createdAt: now,
            updatedAt: now,
        };
        const payment = {
            paymentId: newId(),
            appointmentId: appointment.appointmentId,
            patientId: input.patientId,
            amount: doctor.consultationFee,
            status: 'PENDING',
            method: '',
            transactionReference: '',
            paidAt: null,
            createdAt: now,
        };
        this.store.appointments.push(appointment);
        this.store.payments.push(payment);
        this.save();
        return { appointment: this.appointmentView(appointment), payment: { ...payment } };
    }
    async updateAppointmentStatus(appointmentId, status) {
        const appointment = this.store.appointments.find((a) => a.appointmentId === appointmentId);
        if (!appointment)
            throw new Error('Appointment not found.');
        if (!canTransition(appointment.status, status)) {
            throw new Error(`A ${appointment.status.toLowerCase()} appointment cannot become ${status.toLowerCase()}.`);
        }
        appointment.status = status;
        appointment.updatedAt = new Date().toISOString();
        this.save();
        return this.appointmentView(appointment);
    }
    // ---- Medical records --------------------------------------------------
    async listRecords(filter = {}) {
        let list = this.store.records;
        if (filter.patientId)
            list = list.filter((r) => r.patientId === filter.patientId);
        if (filter.doctorId)
            list = list.filter((r) => r.doctorId === filter.doctorId);
        return list
            .map((r) => this.recordView(r))
            .sort((a, b) => b.recordDate.localeCompare(a.recordDate));
    }
    async createRecord(input) {
        if (!input.diagnosis.trim())
            throw new Error('Please enter a diagnosis.');
        const record = {
            recordId: newId(),
            patientId: input.patientId,
            doctorId: input.doctorId,
            appointmentId: input.appointmentId,
            diagnosis: input.diagnosis.trim(),
            prescription: input.prescription.trim(),
            notes: input.notes.trim(),
            recordDate: todayISO(),
            createdAt: new Date().toISOString(),
        };
        this.store.records.push(record);
        this.save();
        return this.recordView(record);
    }
    // ---- Blood donors -----------------------------------------------------
    async listDonors(filter = {}) {
        const viewer = this.sessionProfile();
        return filterDonors(this.store.donors, filter).map((d) => ({
            ...d,
            phone: visibleDonorPhone(d, { userId: viewer?.id ?? null, role: viewer?.role ?? null }),
        }));
    }
    async listDonorsAdmin() {
        return [...this.store.donors].sort((a, b) => a.donorName.localeCompare(b.donorName));
    }
    async getOwnDonor(userId) {
        return this.store.donors.find((d) => d.userId === userId) ?? null;
    }
    async saveDonor(userId, input, donorId) {
        if (!input.donorName.trim())
            throw new Error('Please enter the donor name.');
        if (!input.phone.trim())
            throw new Error('Please enter a phone number.');
        if (!input.city.trim())
            throw new Error('Please enter the city.');
        if (donorId) {
            const donor = this.store.donors.find((d) => d.donorId === donorId);
            if (!donor)
                throw new Error('Donor registration not found.');
            Object.assign(donor, input);
            this.save();
            return { ...donor };
        }
        if (userId && this.store.donors.some((d) => d.userId === userId)) {
            throw new Error('You already have a donor registration. Update it instead.');
        }
        const donor = {
            donorId: newId(),
            userId,
            ...input,
            createdAt: new Date().toISOString(),
        };
        this.store.donors.push(donor);
        this.save();
        return { ...donor };
    }
    async deleteDonor(donorId) {
        this.store.donors = this.store.donors.filter((d) => d.donorId !== donorId);
        this.save();
    }
    // ---- Payments ---------------------------------------------------------
    async listPayments(filter = {}) {
        let list = this.store.payments;
        if (filter.patientId)
            list = list.filter((p) => p.patientId === filter.patientId);
        if (filter.status && filter.status !== 'ALL') {
            list = list.filter((p) => p.status === filter.status);
        }
        const views = list.map((p) => this.paymentView(p));
        const searched = filter.search
            ? views.filter((v) => `${v.patientName} ${v.doctorName} ${v.appointmentId} ${v.transactionReference}`
                .toLowerCase()
                .includes(filter.search.toLowerCase()))
            : views;
        return searched.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    async updatePayment(paymentId, patch) {
        const payment = this.store.payments.find((p) => p.paymentId === paymentId);
        if (!payment)
            throw new Error('Payment record not found.');
        payment.status = patch.status;
        if (patch.method !== undefined)
            payment.method = patch.method;
        if (patch.transactionReference !== undefined) {
            payment.transactionReference = patch.transactionReference;
        }
        payment.paidAt = patch.status === 'PAID' ? new Date().toISOString() : payment.paidAt;
        this.save();
        return this.paymentView(payment);
    }
    // ---- Admin / profiles -------------------------------------------------
    async listProfiles(role) {
        return this.store.profiles
            .filter((p) => !role || p.role === role)
            .map(publicProfile)
            .sort((a, b) => a.fullName.localeCompare(b.fullName));
    }
    async adminUpdateProfile(id, patch) {
        const account = this.store.profiles.find((p) => p.id === id);
        if (!account)
            throw new Error('Account not found.');
        if (patch.fullName !== undefined)
            account.fullName = patch.fullName.trim();
        if (patch.phone !== undefined)
            account.phone = patch.phone.trim();
        if (patch.isActive !== undefined) {
            account.isActive = patch.isActive;
            const doctor = this.store.doctors.find((d) => d.userId === id);
            if (doctor)
                doctor.isActive = patch.isActive;
        }
        this.save();
        return publicProfile(account);
    }
    async patientsForDoctor(doctorId) {
        const byPatient = new Map();
        for (const a of this.store.appointments.filter((x) => x.doctorId === doctorId)) {
            const entry = byPatient.get(a.patientId) ?? { count: 0, lastVisit: null };
            entry.count += 1;
            if (a.status === 'COMPLETED' && (!entry.lastVisit || a.date > entry.lastVisit)) {
                entry.lastVisit = a.date;
            }
            byPatient.set(a.patientId, entry);
        }
        return [...byPatient.entries()]
            .map(([patientId, info]) => {
            const account = this.store.profiles.find((p) => p.id === patientId);
            return account
                ? { profile: publicProfile(account), appointmentCount: info.count, lastVisit: info.lastVisit }
                : null;
        })
            .filter((x) => x !== null)
            .sort((a, b) => a.profile.fullName.localeCompare(b.profile.fullName));
    }
    // ---- Settings & contact ----------------------------------------------
    async getSettings() {
        return { ...this.store.settings, slotTimes: [...this.store.settings.slotTimes] };
    }
    async updateSettings(patch) {
        this.store.settings = { ...this.store.settings, ...patch };
        this.save();
        return this.getSettings();
    }
    async sendContactMessage(input) {
        this.store.contactMessages.push({
            ...input,
            id: newId(),
            createdAt: new Date().toISOString(),
        });
        this.save();
    }
    async listContactMessages() {
        return [...this.store.contactMessages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
}
