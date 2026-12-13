import { createClient } from '@supabase/supabase-js';
import { canTransition, DEFAULT_SLOT_TIMES, filterDonors, isValidEmail, passwordProblems, todayISO, validateBooking, } from './domain.js';
function str(row, key) {
    const v = row[key];
    return typeof v === 'string' ? v : v == null ? '' : String(v);
}
function num(row, key) {
    const v = row[key];
    return typeof v === 'number' ? v : Number(v ?? 0);
}
function bool(row, key) {
    return row[key] === true;
}
function toProfile(row) {
    return {
        id: str(row, 'id'),
        fullName: str(row, 'full_name'),
        email: str(row, 'email'),
        phone: str(row, 'phone'),
        role: str(row, 'role'),
        isActive: bool(row, 'is_active'),
        createdAt: str(row, 'created_at'),
    };
}
function toDoctor(row, profileActive) {
    return {
        doctorId: str(row, 'doctor_id'),
        userId: row['user_id'] ?? null,
        fullName: str(row, 'full_name'),
        email: str(row, 'email'),
        specialization: str(row, 'specialization'),
        qualification: str(row, 'qualification'),
        experience: num(row, 'experience'),
        phone: str(row, 'phone'),
        consultationFee: num(row, 'consultation_fee'),
        isAvailable: bool(row, 'is_available'),
        isActive: profileActive ?? bool(row, 'is_active'),
        createdAt: str(row, 'created_at'),
    };
}
function toDonor(row) {
    return {
        donorId: str(row, 'donor_id'),
        userId: row['user_id'] ?? null,
        donorName: str(row, 'donor_name'),
        bloodGroup: str(row, 'blood_group'),
        phone: row['phone'] ?? null,
        city: str(row, 'city'),
        isAvailable: bool(row, 'is_available'),
        contactConsent: bool(row, 'contact_consent'),
        createdAt: str(row, 'created_at'),
    };
}
export class SupabaseDataService {
    mode = 'supabase';
    client;
    constructor(url, anonKey) {
        this.client = createClient(url, anonKey);
    }
    async fetchProfile(userId) {
        const { data, error } = await this.client
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();
        if (error)
            throw new Error(error.message);
        return data ? toProfile(data) : null;
    }
    async requireProfile() {
        const profile = await this.getSessionProfile();
        if (!profile)
            throw new Error('You are not signed in.');
        return profile;
    }
    // ---- Auth -------------------------------------------------------------
    async register(input) {
        const email = input.email.trim().toLowerCase();
        if (!input.fullName.trim())
            throw new Error('Please enter your full name.');
        if (!isValidEmail(email))
            throw new Error('Please enter a valid email address.');
        const problems = passwordProblems(input.password);
        if (problems.length > 0)
            throw new Error(`Password needs ${problems.join(', ')}.`);
        const { data, error } = await this.client.auth.signUp({
            email,
            password: input.password,
            options: {
                data: {
                    full_name: input.fullName.trim(),
                    phone: input.phone.trim(),
                    // The database trigger clamps this to PATIENT/DOCTOR; ADMIN can
                    // never be self-assigned.
                    role: input.role,
                },
            },
        });
        if (error)
            throw new Error(error.message);
        if (!data.session || !data.user) {
            return {
                profile: null,
                message: 'Account created. Please confirm your email using the link we sent, then sign in with the same email and password.',
            };
        }
        if (input.role === 'DOCTOR') {
            // Link an admin-created directory profile with this email if present,
            // otherwise create the doctor profile now.
            const { data: existing } = await this.client
                .from('doctors')
                .select('doctor_id')
                .eq('email', email)
                .is('user_id', null)
                .maybeSingle();
            if (existing) {
                await this.client
                    .from('doctors')
                    .update({ user_id: data.user.id, full_name: input.fullName.trim(), phone: input.phone.trim() })
                    .eq('doctor_id', existing['doctor_id']);
            }
            else {
                const { error: doctorError } = await this.client.from('doctors').insert({
                    user_id: data.user.id,
                    full_name: input.fullName.trim(),
                    email,
                    phone: input.phone.trim(),
                    specialization: input.doctor?.specialization.trim() || 'General Medicine',
                    qualification: input.doctor?.qualification.trim() || '',
                    experience: input.doctor?.experience ?? 0,
                    consultation_fee: input.doctor?.consultationFee ?? 0,
                    is_available: true,
                });
                if (doctorError)
                    throw new Error(doctorError.message);
            }
        }
        const profile = await this.fetchProfile(data.user.id);
        return {
            profile,
            message: 'Account created. You are signed in — next time, sign in with the same email and password.',
        };
    }
    async login(email, password) {
        const { data, error } = await this.client.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
        });
        if (error || !data.user)
            throw new Error('Wrong email or password.');
        const profile = await this.fetchProfile(data.user.id);
        if (!profile) {
            await this.client.auth.signOut();
            throw new Error('Your profile could not be loaded. Please contact the administrator.');
        }
        if (!profile.isActive) {
            await this.client.auth.signOut();
            throw new Error('This account has been deactivated. Please contact the administrator.');
        }
        return profile;
    }
    async logout() {
        await this.client.auth.signOut();
    }
    async getSessionProfile() {
        const { data } = await this.client.auth.getSession();
        const userId = data.session?.user.id;
        if (!userId)
            return null;
        const profile = await this.fetchProfile(userId);
        if (!profile || !profile.isActive) {
            await this.client.auth.signOut();
            return null;
        }
        return profile;
    }
    async requestPasswordReset(email) {
        const { error } = await this.client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
            redirectTo: window.location.origin + window.location.pathname,
        });
        if (error)
            throw new Error(error.message);
        return 'If an account exists for that email, a password reset link has been sent.';
    }
    async updateOwnProfile(patch) {
        const me = await this.requireProfile();
        if (!patch.fullName.trim())
            throw new Error('Name cannot be empty.');
        const { data, error } = await this.client
            .from('profiles')
            .update({ full_name: patch.fullName.trim(), phone: patch.phone.trim() })
            .eq('id', me.id)
            .select('*')
            .single();
        if (error)
            throw new Error(error.message);
        return toProfile(data);
    }
    // ---- Doctors ----------------------------------------------------------
    async listDoctors(options) {
        const { data, error } = await this.client
            .from('doctors')
            .select('*')
            .order('full_name');
        if (error)
            throw new Error(error.message);
        let doctors = data.map((r) => toDoctor(r, true));
        if (options?.activeOnly) {
            doctors = doctors.filter((d) => d.isAvailable);
        }
        return doctors;
    }
    async getDoctorByUserId(userId) {
        const { data, error } = await this.client
            .from('doctors')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle();
        if (error)
            throw new Error(error.message);
        return data ? toDoctor(data, true) : null;
    }
    async updateDoctorProfile(doctorId, patch) {
        const update = {};
        if (patch.fullName !== undefined)
            update['full_name'] = patch.fullName;
        if (patch.phone !== undefined)
            update['phone'] = patch.phone;
        if (patch.specialization !== undefined)
            update['specialization'] = patch.specialization;
        if (patch.qualification !== undefined)
            update['qualification'] = patch.qualification;
        if (patch.experience !== undefined)
            update['experience'] = patch.experience;
        if (patch.consultationFee !== undefined)
            update['consultation_fee'] = patch.consultationFee;
        if (patch.isAvailable !== undefined)
            update['is_available'] = patch.isAvailable;
        const { data, error } = await this.client
            .from('doctors')
            .update(update)
            .eq('doctor_id', doctorId)
            .select('*')
            .single();
        if (error)
            throw new Error(error.message);
        return toDoctor(data, true);
    }
    async adminCreateDoctor(input) {
        const email = input.email.trim().toLowerCase();
        if (!isValidEmail(email))
            throw new Error('Please enter a valid doctor email.');
        // Creating an auth user for someone else requires the service-role key,
        // which must never ship in the browser. We create the directory profile;
        // the doctor registers with the same email and the accounts link.
        const { data, error } = await this.client
            .from('doctors')
            .insert({
            full_name: input.fullName.trim(),
            email,
            phone: input.phone.trim(),
            specialization: input.specialization.trim(),
            qualification: input.qualification.trim(),
            experience: input.experience,
            consultation_fee: input.consultationFee,
            is_available: input.isAvailable,
        })
            .select('*')
            .single();
        if (error)
            throw new Error(error.message);
        return {
            doctor: toDoctor(data, true),
            message: 'Doctor directory profile created. Ask the doctor to register with this email — their login will link to this profile automatically.',
        };
    }
    async adminSetDoctorActive(doctorId, isActive) {
        const { data: doctor, error } = await this.client
            .from('doctors')
            .select('user_id')
            .eq('doctor_id', doctorId)
            .maybeSingle();
        if (error)
            throw new Error(error.message);
        const userId = doctor?.['user_id'];
        if (userId) {
            const { error: profileError } = await this.client
                .from('profiles')
                .update({ is_active: isActive })
                .eq('id', userId);
            if (profileError)
                throw new Error(profileError.message);
        }
        const { error: availError } = await this.client
            .from('doctors')
            .update({ is_available: isActive })
            .eq('doctor_id', doctorId);
        if (availError)
            throw new Error(availError.message);
    }
    // ---- Appointments -----------------------------------------------------
    async appointmentViews(rows) {
        const doctorIds = [...new Set(rows.map((r) => str(r, 'doctor_id')))];
        const patientIds = [...new Set(rows.map((r) => str(r, 'patient_id')))];
        const [{ data: doctors }, { data: patients }] = await Promise.all([
            doctorIds.length
                ? this.client.from('doctors').select('doctor_id, full_name, specialization').in('doctor_id', doctorIds)
                : Promise.resolve({ data: [] }),
            patientIds.length
                ? this.client.from('profiles').select('id, full_name').in('id', patientIds)
                : Promise.resolve({ data: [] }),
        ]);
        const doctorMap = new Map(doctors.map((d) => [str(d, 'doctor_id'), d]));
        const patientMap = new Map(patients.map((p) => [str(p, 'id'), p]));
        return rows.map((r) => {
            const doctor = doctorMap.get(str(r, 'doctor_id'));
            const patient = patientMap.get(str(r, 'patient_id'));
            return {
                appointmentId: str(r, 'appointment_id'),
                patientId: str(r, 'patient_id'),
                doctorId: str(r, 'doctor_id'),
                date: str(r, 'appointment_date'),
                time: str(r, 'appointment_time').slice(0, 5),
                reason: str(r, 'reason'),
                status: str(r, 'status'),
                createdAt: str(r, 'created_at'),
                updatedAt: str(r, 'updated_at'),
                patientName: patient ? str(patient, 'full_name') : 'Patient',
                doctorName: doctor ? str(doctor, 'full_name') : 'Doctor',
                specialization: doctor ? str(doctor, 'specialization') : '',
            };
        });
    }
    async listAppointments(filter = {}) {
        let query = this.client
            .from('appointments')
            .select('*')
            .order('appointment_date', { ascending: false })
            .order('appointment_time', { ascending: false });
        if (filter.patientId)
            query = query.eq('patient_id', filter.patientId);
        if (filter.doctorId)
            query = query.eq('doctor_id', filter.doctorId);
        if (filter.status && filter.status !== 'ALL')
            query = query.eq('status', filter.status);
        if (filter.date)
            query = query.eq('appointment_date', filter.date);
        const { data, error } = await query;
        if (error)
            throw new Error(error.message);
        const views = await this.appointmentViews(data);
        if (!filter.search)
            return views;
        const q = filter.search.toLowerCase();
        return views.filter((v) => `${v.patientName} ${v.doctorName} ${v.reason} ${v.appointmentId}`.toLowerCase().includes(q));
    }
    async bookAppointment(input) {
        const settings = await this.getSettings();
        const { data: sameDay, error: checkError } = await this.client
            .from('appointments')
            .select('doctor_id, appointment_date, appointment_time, status')
            .eq('doctor_id', input.doctorId)
            .eq('appointment_date', input.date);
        if (checkError)
            throw new Error(checkError.message);
        const error = validateBooking({
            ...input,
            slotTimes: settings.slotTimes,
            existing: sameDay.map((r) => ({
                doctorId: str(r, 'doctor_id'),
                date: str(r, 'appointment_date'),
                time: str(r, 'appointment_time').slice(0, 5),
                status: str(r, 'status'),
            })),
        });
        if (error)
            throw new Error(error);
        const { data: doctorRow, error: doctorError } = await this.client
            .from('doctors')
            .select('consultation_fee, is_available')
            .eq('doctor_id', input.doctorId)
            .single();
        if (doctorError)
            throw new Error(doctorError.message);
        if (!bool(doctorRow, 'is_available')) {
            throw new Error('This doctor is not currently available for booking.');
        }
        const { data, error: insertError } = await this.client
            .from('appointments')
            .insert({
            patient_id: input.patientId,
            doctor_id: input.doctorId,
            appointment_date: input.date,
            appointment_time: input.time,
            reason: input.reason.trim(),
            status: 'PENDING',
        })
            .select('*')
            .single();
        if (insertError) {
            // The partial unique index also guards this at the database level.
            if (insertError.code === '23505') {
                throw new Error('That time slot was just booked. Please choose another slot.');
            }
            throw new Error(insertError.message);
        }
        const appointment = (await this.appointmentViews([data]))[0];
        const { data: paymentRow, error: paymentError } = await this.client
            .from('payments')
            .insert({
            appointment_id: appointment.appointmentId,
            patient_id: input.patientId,
            amount: num(doctorRow, 'consultation_fee'),
            payment_status: 'PENDING',
        })
            .select('*')
            .single();
        if (paymentError) {
            // Never silently delete the appointment because payment recording failed.
            throw new Error(`Appointment booked (ID ${appointment.appointmentId}) but the payment record could not be created: ${paymentError.message}`);
        }
        const p = paymentRow;
        return {
            appointment,
            payment: {
                paymentId: str(p, 'payment_id'),
                appointmentId: str(p, 'appointment_id'),
                patientId: str(p, 'patient_id'),
                amount: num(p, 'amount'),
                status: str(p, 'payment_status'),
                method: str(p, 'payment_method'),
                transactionReference: str(p, 'transaction_reference'),
                paidAt: p['paid_at'] ?? null,
                createdAt: str(p, 'created_at'),
            },
        };
    }
    async updateAppointmentStatus(appointmentId, status) {
        const { data: current, error: fetchError } = await this.client
            .from('appointments')
            .select('status')
            .eq('appointment_id', appointmentId)
            .single();
        if (fetchError)
            throw new Error(fetchError.message);
        const from = str(current, 'status');
        if (!canTransition(from, status)) {
            throw new Error(`A ${from.toLowerCase()} appointment cannot become ${status.toLowerCase()}.`);
        }
        const { data, error } = await this.client
            .from('appointments')
            .update({ status })
            .eq('appointment_id', appointmentId)
            .select('*')
            .single();
        if (error)
            throw new Error(error.message);
        return (await this.appointmentViews([data]))[0];
    }
    // ---- Medical records --------------------------------------------------
    async listRecords(filter = {}) {
        let query = this.client
            .from('medical_records')
            .select('*')
            .order('record_date', { ascending: false });
        if (filter.patientId)
            query = query.eq('patient_id', filter.patientId);
        if (filter.doctorId)
            query = query.eq('doctor_id', filter.doctorId);
        const { data, error } = await query;
        if (error)
            throw new Error(error.message);
        const rows = data;
        const doctorIds = [...new Set(rows.map((r) => str(r, 'doctor_id')))];
        const patientIds = [...new Set(rows.map((r) => str(r, 'patient_id')))];
        const [{ data: doctors }, { data: patients }] = await Promise.all([
            doctorIds.length
                ? this.client.from('doctors').select('doctor_id, full_name').in('doctor_id', doctorIds)
                : Promise.resolve({ data: [] }),
            patientIds.length
                ? this.client.from('profiles').select('id, full_name').in('id', patientIds)
                : Promise.resolve({ data: [] }),
        ]);
        const doctorMap = new Map(doctors.map((d) => [str(d, 'doctor_id'), str(d, 'full_name')]));
        const patientMap = new Map(patients.map((p) => [str(p, 'id'), str(p, 'full_name')]));
        return rows.map((r) => ({
            recordId: str(r, 'record_id'),
            patientId: str(r, 'patient_id'),
            doctorId: str(r, 'doctor_id'),
            appointmentId: r['appointment_id'] ?? null,
            diagnosis: str(r, 'diagnosis'),
            prescription: str(r, 'prescription'),
            notes: str(r, 'notes'),
            recordDate: str(r, 'record_date'),
            createdAt: str(r, 'created_at'),
            patientName: patientMap.get(str(r, 'patient_id')) ?? 'Patient',
            doctorName: doctorMap.get(str(r, 'doctor_id')) ?? 'Doctor',
        }));
    }
    async createRecord(input) {
        if (!input.diagnosis.trim())
            throw new Error('Please enter a diagnosis.');
        const { data, error } = await this.client
            .from('medical_records')
            .insert({
            patient_id: input.patientId,
            doctor_id: input.doctorId,
            appointment_id: input.appointmentId,
            diagnosis: input.diagnosis.trim(),
            prescription: input.prescription.trim(),
            notes: input.notes.trim(),
            record_date: todayISO(),
        })
            .select('*')
            .single();
        if (error)
            throw new Error(error.message);
        const [view] = await this.listRecords({ doctorId: input.doctorId }).then((all) => all.filter((r) => r.recordId === str(data, 'record_id')));
        return view;
    }
    // ---- Blood donors -----------------------------------------------------
    async listDonors(filter = {}) {
        // Directory view: phone is null unless the donor consented (or it is
        // the viewer's own row / admin — enforced in the view definition).
        const { data, error } = await this.client
            .from('blood_donor_directory')
            .select('*')
            .order('donor_name');
        if (error)
            throw new Error(error.message);
        return filterDonors(data.map(toDonor), filter);
    }
    async listDonorsAdmin() {
        const { data, error } = await this.client
            .from('blood_donors')
            .select('*')
            .order('donor_name');
        if (error)
            throw new Error(error.message);
        return data.map(toDonor);
    }
    async getOwnDonor(userId) {
        const { data, error } = await this.client
            .from('blood_donors')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle();
        if (error)
            throw new Error(error.message);
        return data ? toDonor(data) : null;
    }
    async saveDonor(userId, input, donorId) {
        if (!input.donorName.trim())
            throw new Error('Please enter the donor name.');
        if (!input.phone.trim())
            throw new Error('Please enter a phone number.');
        if (!input.city.trim())
            throw new Error('Please enter the city.');
        const payload = {
            donor_name: input.donorName.trim(),
            blood_group: input.bloodGroup,
            phone: input.phone.trim(),
            city: input.city.trim(),
            is_available: input.isAvailable,
            contact_consent: input.contactConsent,
        };
        if (donorId) {
            const { data, error } = await this.client
                .from('blood_donors')
                .update(payload)
                .eq('donor_id', donorId)
                .select('*')
                .single();
            if (error)
                throw new Error(error.message);
            return toDonor(data);
        }
        const { data, error } = await this.client
            .from('blood_donors')
            .insert({ ...payload, user_id: userId })
            .select('*')
            .single();
        if (error) {
            if (error.code === '23505') {
                throw new Error('You already have a donor registration. Update it instead.');
            }
            throw new Error(error.message);
        }
        return toDonor(data);
    }
    async deleteDonor(donorId) {
        const { error } = await this.client.from('blood_donors').delete().eq('donor_id', donorId);
        if (error)
            throw new Error(error.message);
    }
    // ---- Payments ---------------------------------------------------------
    async listPayments(filter = {}) {
        let query = this.client
            .from('payments')
            .select('*')
            .order('created_at', { ascending: false });
        if (filter.patientId)
            query = query.eq('patient_id', filter.patientId);
        if (filter.status && filter.status !== 'ALL')
            query = query.eq('payment_status', filter.status);
        const { data, error } = await query;
        if (error)
            throw new Error(error.message);
        const rows = data;
        const appointmentIds = [...new Set(rows.map((r) => str(r, 'appointment_id')))];
        const patientIds = [...new Set(rows.map((r) => str(r, 'patient_id')))];
        const [{ data: appointments }, { data: patients }] = await Promise.all([
            appointmentIds.length
                ? this.client
                    .from('appointments')
                    .select('appointment_id, appointment_date, doctor_id')
                    .in('appointment_id', appointmentIds)
                : Promise.resolve({ data: [] }),
            patientIds.length
                ? this.client.from('profiles').select('id, full_name').in('id', patientIds)
                : Promise.resolve({ data: [] }),
        ]);
        const appointmentMap = new Map(appointments.map((a) => [str(a, 'appointment_id'), a]));
        const patientMap = new Map(patients.map((p) => [str(p, 'id'), str(p, 'full_name')]));
        const doctorIds = [
            ...new Set(appointments.map((a) => str(a, 'doctor_id'))),
        ];
        const { data: doctors } = doctorIds.length
            ? await this.client.from('doctors').select('doctor_id, full_name').in('doctor_id', doctorIds)
            : { data: [] };
        const doctorMap = new Map(doctors.map((d) => [str(d, 'doctor_id'), str(d, 'full_name')]));
        const views = rows.map((r) => {
            const appointment = appointmentMap.get(str(r, 'appointment_id'));
            return {
                paymentId: str(r, 'payment_id'),
                appointmentId: str(r, 'appointment_id'),
                patientId: str(r, 'patient_id'),
                amount: num(r, 'amount'),
                status: str(r, 'payment_status'),
                method: str(r, 'payment_method'),
                transactionReference: str(r, 'transaction_reference'),
                paidAt: r['paid_at'] ?? null,
                createdAt: str(r, 'created_at'),
                patientName: patientMap.get(str(r, 'patient_id')) ?? 'Patient',
                doctorName: appointment
                    ? (doctorMap.get(str(appointment, 'doctor_id')) ?? 'Doctor')
                    : 'Doctor',
                appointmentDate: appointment ? str(appointment, 'appointment_date') : '',
            };
        });
        if (!filter.search)
            return views;
        const q = filter.search.toLowerCase();
        return views.filter((v) => `${v.patientName} ${v.doctorName} ${v.appointmentId} ${v.transactionReference}`
            .toLowerCase()
            .includes(q));
    }
    async updatePayment(paymentId, patch) {
        const update = { payment_status: patch.status };
        if (patch.method !== undefined)
            update['payment_method'] = patch.method;
        if (patch.transactionReference !== undefined) {
            update['transaction_reference'] = patch.transactionReference;
        }
        if (patch.status === 'PAID')
            update['paid_at'] = new Date().toISOString();
        const { error } = await this.client
            .from('payments')
            .update(update)
            .eq('payment_id', paymentId);
        if (error)
            throw new Error(error.message);
        const all = await this.listPayments();
        const updated = all.find((p) => p.paymentId === paymentId);
        if (!updated)
            throw new Error('Payment record not found after update.');
        return updated;
    }
    // ---- Admin / profiles -------------------------------------------------
    async listProfiles(role) {
        let query = this.client.from('profiles').select('*').order('full_name');
        if (role)
            query = query.eq('role', role);
        const { data, error } = await query;
        if (error)
            throw new Error(error.message);
        return data.map(toProfile);
    }
    async adminUpdateProfile(id, patch) {
        const update = {};
        if (patch.fullName !== undefined)
            update['full_name'] = patch.fullName.trim();
        if (patch.phone !== undefined)
            update['phone'] = patch.phone.trim();
        if (patch.isActive !== undefined)
            update['is_active'] = patch.isActive;
        const { data, error } = await this.client
            .from('profiles')
            .update(update)
            .eq('id', id)
            .select('*')
            .single();
        if (error)
            throw new Error(error.message);
        return toProfile(data);
    }
    async patientsForDoctor(doctorId) {
        const appointments = await this.listAppointments({ doctorId });
        const byPatient = new Map();
        for (const a of appointments) {
            const entry = byPatient.get(a.patientId) ?? { count: 0, lastVisit: null };
            entry.count += 1;
            if (a.status === 'COMPLETED' && (!entry.lastVisit || a.date > entry.lastVisit)) {
                entry.lastVisit = a.date;
            }
            byPatient.set(a.patientId, entry);
        }
        const ids = [...byPatient.keys()];
        if (ids.length === 0)
            return [];
        const { data, error } = await this.client.from('profiles').select('*').in('id', ids);
        if (error)
            throw new Error(error.message);
        return data
            .map(toProfile)
            .map((profile) => ({
            profile,
            appointmentCount: byPatient.get(profile.id)?.count ?? 0,
            lastVisit: byPatient.get(profile.id)?.lastVisit ?? null,
        }))
            .sort((a, b) => a.profile.fullName.localeCompare(b.profile.fullName));
    }
    // ---- Settings & contact ----------------------------------------------
    async getSettings() {
        const fallback = {
            appName: 'MediConnect',
            contactEmail: 'support@mediconnect.example',
            contactPhone: '+91 90000 00000',
            address: 'MediConnect, Karnataka, India',
            slotTimes: [...DEFAULT_SLOT_TIMES],
        };
        const { data, error } = await this.client
            .from('system_settings')
            .select('*')
            .eq('id', 1)
            .maybeSingle();
        if (error || !data)
            return fallback;
        const row = data;
        const slots = row['slot_times'];
        return {
            appName: str(row, 'app_name') || fallback.appName,
            contactEmail: str(row, 'contact_email') || fallback.contactEmail,
            contactPhone: str(row, 'contact_phone') || fallback.contactPhone,
            address: str(row, 'address') || fallback.address,
            slotTimes: Array.isArray(slots) && slots.length > 0 ? slots : fallback.slotTimes,
        };
    }
    async updateSettings(patch) {
        const current = await this.getSettings();
        const next = { ...current, ...patch };
        const { error } = await this.client.from('system_settings').upsert({
            id: 1,
            app_name: next.appName,
            contact_email: next.contactEmail,
            contact_phone: next.contactPhone,
            address: next.address,
            slot_times: next.slotTimes,
        });
        if (error)
            throw new Error(error.message);
        return next;
    }
    async sendContactMessage(input) {
        const { error } = await this.client.from('contact_messages').insert({
            name: input.name,
            email: input.email,
            subject: input.subject,
            message: input.message,
        });
        if (error)
            throw new Error(error.message);
    }
    async listContactMessages() {
        const { data, error } = await this.client
            .from('contact_messages')
            .select('*')
            .order('created_at', { ascending: false });
        if (error)
            throw new Error(error.message);
        return data.map((r) => ({
            id: str(r, 'id'),
            name: str(r, 'name'),
            email: str(r, 'email'),
            subject: str(r, 'subject'),
            message: str(r, 'message'),
            createdAt: str(r, 'created_at'),
        }));
    }
}
