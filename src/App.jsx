import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardLayout, PublicLayout } from './components/layouts';
import Chatbot from './components/Chatbot';
import { Loading } from './components/ui';
import { roleHomePath } from './lib/domain';
import { warmUpEngine } from './services/coreEngine';

const Landing = lazy(() => import('./pages/public/Landing'));
const About = lazy(() => import('./pages/public/About'));
const Contact = lazy(() => import('./pages/public/Contact'));
const Login = lazy(() => import('./pages/public/Login'));
const Register = lazy(() => import('./pages/public/Register'));
const ForgotPassword = lazy(() => import('./pages/public/ForgotPassword'));

const PatientDashboard = lazy(() => import('./pages/patient/PatientDashboard'));
const BookAppointment = lazy(() => import('./pages/patient/BookAppointment'));
const MyAppointments = lazy(() => import('./pages/patient/MyAppointments'));
const PatientRecords = lazy(() => import('./pages/patient/PatientRecords'));
const DonorRegister = lazy(() => import('./pages/patient/DonorRegister'));
const DonorDirectory = lazy(() => import('./pages/patient/DonorDirectory'));
const PatientProfile = lazy(() => import('./pages/patient/PatientProfile'));

const DoctorDashboard = lazy(() => import('./pages/doctor/DoctorDashboard'));
const DoctorAppointments = lazy(() => import('./pages/doctor/DoctorAppointments'));
const DoctorPatients = lazy(() => import('./pages/doctor/DoctorPatients'));
const DoctorRecords = lazy(() => import('./pages/doctor/DoctorRecords'));
const DoctorProfile = lazy(() => import('./pages/doctor/DoctorProfile'));

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const PatientManagement = lazy(() => import('./pages/admin/PatientManagement'));
const DoctorManagement = lazy(() => import('./pages/admin/DoctorManagement'));
const AppointmentManagement = lazy(() => import('./pages/admin/AppointmentManagement'));
const PaymentManagement = lazy(() => import('./pages/admin/PaymentManagement'));
const RevenueReports = lazy(() => import('./pages/admin/RevenueReports'));
const DonorManagement = lazy(() => import('./pages/admin/DonorManagement'));
const SystemSettings = lazy(() => import('./pages/admin/SystemSettings'));

/** Role guard: unauthenticated → login; wrong role → own dashboard. */
function RequireRole({ role, children }) {
  const { profile, loading } = useAuth();
  if (loading) return <Loading label="Checking your session…" />;
  if (!profile) return <Navigate to="/login" replace />;
  if (profile.role !== role) return <Navigate to={roleHomePath(profile.role)} replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
}

export default function App() {
  // Load the Rust/WebAssembly core engine in the background; every call
  // site falls back to identical JavaScript if WASM is unavailable.
  useEffect(() => {
    warmUpEngine();
  }, []);

  return (
    <HashRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<Landing />} />
                <Route path="about" element={<About />} />
                <Route path="contact" element={<Contact />} />
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="forgot-password" element={<ForgotPassword />} />
              </Route>

              <Route path="patient" element={<RequireRole role="PATIENT"><PatientDashboard /></RequireRole>} />
              <Route path="patient/book" element={<RequireRole role="PATIENT"><BookAppointment /></RequireRole>} />
              <Route path="patient/appointments" element={<RequireRole role="PATIENT"><MyAppointments /></RequireRole>} />
              <Route path="patient/records" element={<RequireRole role="PATIENT"><PatientRecords /></RequireRole>} />
              <Route path="patient/donor-register" element={<RequireRole role="PATIENT"><DonorRegister /></RequireRole>} />
              <Route path="patient/donors" element={<RequireRole role="PATIENT"><DonorDirectory /></RequireRole>} />
              <Route path="patient/profile" element={<RequireRole role="PATIENT"><PatientProfile /></RequireRole>} />

              <Route path="doctor" element={<RequireRole role="DOCTOR"><DoctorDashboard /></RequireRole>} />
              <Route path="doctor/appointments" element={<RequireRole role="DOCTOR"><DoctorAppointments /></RequireRole>} />
              <Route path="doctor/patients" element={<RequireRole role="DOCTOR"><DoctorPatients /></RequireRole>} />
              <Route path="doctor/records" element={<RequireRole role="DOCTOR"><DoctorRecords /></RequireRole>} />
              <Route path="doctor/profile" element={<RequireRole role="DOCTOR"><DoctorProfile /></RequireRole>} />

              <Route path="admin" element={<RequireRole role="ADMIN"><AdminDashboard /></RequireRole>} />
              <Route path="admin/patients" element={<RequireRole role="ADMIN"><PatientManagement /></RequireRole>} />
              <Route path="admin/doctors" element={<RequireRole role="ADMIN"><DoctorManagement /></RequireRole>} />
              <Route path="admin/appointments" element={<RequireRole role="ADMIN"><AppointmentManagement /></RequireRole>} />
              <Route path="admin/payments" element={<RequireRole role="ADMIN"><PaymentManagement /></RequireRole>} />
              <Route path="admin/revenue" element={<RequireRole role="ADMIN"><RevenueReports /></RequireRole>} />
              <Route path="admin/donors" element={<RequireRole role="ADMIN"><DonorManagement /></RequireRole>} />
              <Route path="admin/settings" element={<RequireRole role="ADMIN"><SystemSettings /></RequireRole>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <Chatbot />
        </ToastProvider>
      </AuthProvider>
    </HashRouter>
  );
}
