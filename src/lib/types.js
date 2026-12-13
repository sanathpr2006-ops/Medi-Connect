/**
 * Shared shapes for MediConnect, documented with JSDoc (the codebase is
 * plain JavaScript). Every page talks to the data layer through these
 * objects; two implementations exist — Supabase (real backend) and Local
 * (browser demo mode) — behind the same interface.
 *
 * @typedef {'PATIENT'|'DOCTOR'|'ADMIN'} Role
 * @typedef {'PATIENT'|'DOCTOR'} PublicRole
 *
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string} fullName
 * @property {string} email
 * @property {string} phone
 * @property {Role} role
 * @property {boolean} isActive
 * @property {string} createdAt
 *
 * @typedef {Object} Doctor
 * @property {string} doctorId
 * @property {string|null} userId
 * @property {string} fullName
 * @property {string} email
 * @property {string} specialization
 * @property {string} qualification
 * @property {number} experience
 * @property {string} phone
 * @property {number} consultationFee
 * @property {boolean} isAvailable
 * @property {boolean} isActive
 * @property {string} createdAt
 *
 * @typedef {'PENDING'|'CONFIRMED'|'REJECTED'|'COMPLETED'|'CANCELLED'} AppointmentStatus
 *
 * @typedef {Object} Appointment
 * @property {string} appointmentId
 * @property {string} patientId
 * @property {string} doctorId
 * @property {string} date - YYYY-MM-DD
 * @property {string} time - HH:MM (24h)
 * @property {string} reason
 * @property {AppointmentStatus} status
 * @property {string} createdAt
 * @property {string} updatedAt
 *
 * @typedef {Appointment & {patientName: string, doctorName: string, specialization: string}} AppointmentView
 *
 * @typedef {Object} MedicalRecord
 * @property {string} recordId
 * @property {string} patientId
 * @property {string} doctorId
 * @property {string|null} appointmentId
 * @property {string} diagnosis
 * @property {string} prescription
 * @property {string} notes
 * @property {string} recordDate
 * @property {string} createdAt
 *
 * @typedef {MedicalRecord & {patientName: string, doctorName: string}} MedicalRecordView
 *
 * @typedef {Object} BloodDonor
 * @property {string} donorId
 * @property {string|null} userId
 * @property {string} donorName
 * @property {string} bloodGroup
 * @property {string|null} phone - null when the donor has not consented to sharing it
 * @property {string} city
 * @property {boolean} isAvailable
 * @property {boolean} contactConsent
 * @property {string} createdAt
 *
 * @typedef {'PENDING'|'PAID'|'FAILED'|'REFUNDED'} PaymentStatus
 *
 * @typedef {Object} Payment
 * @property {string} paymentId
 * @property {string} appointmentId
 * @property {string} patientId
 * @property {number} amount
 * @property {PaymentStatus} status
 * @property {string} method
 * @property {string} transactionReference
 * @property {string|null} paidAt
 * @property {string} createdAt
 *
 * @typedef {Payment & {patientName: string, doctorName: string, appointmentDate: string}} PaymentView
 *
 * @typedef {Object} SystemSettings
 * @property {string} appName
 * @property {string} contactEmail
 * @property {string} contactPhone
 * @property {string} address
 * @property {string[]} slotTimes
 *
 * @typedef {Object} ContactMessage
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {string} subject
 * @property {string} message
 * @property {string} createdAt
 */

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED'];

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'];
