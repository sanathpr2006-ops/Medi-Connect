import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  CreditCard,
  Droplets,
  FileHeart,
  HeartPulse,
  Home,
  Info,
  LayoutDashboard,
  Mail,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Stethoscope,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { roleHomePath } from '../lib/domain';
import { Logo } from './ui';

/** Header/footer shell for public pages — original hospital-portal look. */
export function PublicLayout() {
  const { profile } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const links = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/about', label: 'About', icon: Info },
    { to: '/#services', label: 'Services', icon: Sparkles },
    { to: '/contact', label: 'Contact', icon: Mail },
  ];
  // Login keeps the original light theme; register/forgot sit on flat
  // deep navy; everything else gets the glowing dark portal surface.
  const surface =
    pathname === '/login'
      ? 'portal-surface-light'
      : pathname === '/register' || pathname === '/forgot-password'
        ? 'portal-surface-flat'
        : 'portal-surface';

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-portal-pill text-portal-cyan shadow-[0_0_16px_rgba(53,213,255,0.35)]'
        : 'text-portal-pale hover:bg-portal-pill hover:text-portal-cyan'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-portal-bg">
      <header className="sticky top-0 z-40 border-b border-portal-cyan/25 bg-portal-header shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
        <div className="mx-auto flex min-h-[90px] max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link to="/" aria-label="MediConnect home" className="shrink-0 rounded-xl bg-white px-2 py-1">
            <Logo className="h-11 w-[150px] sm:h-[60px] sm:w-[185px]" />
          </Link>
          <nav className="hidden items-center gap-1.5 md:flex" aria-label="Main">
            {links.map((l) =>
              l.to.includes('#') ? (
                <Link key={l.label} to={l.to} className={navLinkClass({ isActive: false })}>
                  <l.icon className="h-4 w-4" aria-hidden />
                  {l.label}
                </Link>
              ) : (
                <NavLink key={l.label} to={l.to} end={l.end} className={navLinkClass}>
                  <l.icon className="h-4 w-4" aria-hidden />
                  {l.label}
                </NavLink>
              ),
            )}
            {profile ? (
              <Link to={roleHomePath(profile.role)} className="btn-glow ml-2 px-6! py-2.5! text-sm">
                My Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login?as=doctor" className="btn-ghost-cyan ml-2 px-6! py-2.5! text-sm">
                  <Stethoscope className="h-4 w-4" aria-hidden />
                  Doctor
                </Link>
                <Link to="/login" className="btn-glow px-6! py-2.5! text-sm">
                  Login
                </Link>
                <Link to="/register" className="btn-ghost-cyan px-6! py-2.5! text-sm">
                  Register
                </Link>
              </>
            )}
          </nav>
          <button
            type="button"
            className="rounded-lg border border-portal-cyan/40 p-2 text-portal-cyan md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-portal-cyan/20 bg-portal-header px-4 py-3 md:hidden" aria-label="Mobile">
            <div className="flex flex-col gap-1">
              {links.map((l) => (
                <Link
                  key={l.label}
                  to={l.to}
                  className="flex items-center gap-2 rounded-full px-3.5 py-2.5 font-semibold text-portal-pale hover:bg-portal-pill hover:text-portal-cyan"
                  onClick={() => setOpen(false)}
                >
                  <l.icon className="h-4 w-4" aria-hidden />
                  {l.label}
                </Link>
              ))}
              {profile ? (
                <Link
                  to={roleHomePath(profile.role)}
                  className="btn-glow mt-2"
                  onClick={() => setOpen(false)}
                >
                  My Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login?as=doctor" className="btn-ghost-cyan mt-2" onClick={() => setOpen(false)}>
                    <Stethoscope className="h-4 w-4" aria-hidden />
                    Doctor Login
                  </Link>
                  <Link to="/login" className="btn-glow mt-2" onClick={() => setOpen(false)}>
                    Login
                  </Link>
                  <Link to="/register" className="btn-ghost-cyan mt-2" onClick={() => setOpen(false)}>
                    Register
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </header>
      <main className={`flex-1 ${surface}`}>
        <Outlet />
      </main>
      <footer className="border-t border-portal-cyan/20 bg-portal-header px-4 py-6 text-center">
        <p className="text-sm text-portal-pale-2">© 2026 MediConnect | Patient Healthcare System</p>
        <p className="mt-1 text-xs text-portal-pale-2/80">
          Connecting Patients, Doctors &amp; Better Healthcare. In an emergency, call your local
          emergency number.
        </p>
        <nav className="mt-3 flex items-center justify-center gap-5 text-sm" aria-label="Footer">
          <Link className="font-semibold text-portal-pale hover:text-portal-cyan" to="/about">
            Privacy Policy
          </Link>
          <Link className="font-semibold text-portal-pale hover:text-portal-cyan" to="/contact">
            Terms
          </Link>
          <Link className="font-semibold text-portal-pale hover:text-portal-cyan" to="/login">
            Login
          </Link>
          <Link className="font-semibold text-portal-pale hover:text-portal-cyan" to="/register">
            Register
          </Link>
        </nav>
      </footer>
    </div>
  );
}

const NAV_BY_ROLE = {
  PATIENT: {
    title: 'Patient Dashboard',
    items: [
      { to: '/patient', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/patient/book', label: 'Book Appointment', icon: CalendarPlus },
      { to: '/patient/appointments', label: 'My Appointments', icon: CalendarDays },
      { to: '/patient/records', label: 'Medical Records', icon: FileHeart },
      { to: '/patient/donor-register', label: 'Blood Donor Registration', icon: Droplets },
      { to: '/patient/donors', label: 'Blood Donor Directory', icon: HeartPulse },
      { to: '/patient/profile', label: 'My Profile', icon: UserRound },
    ],
  },
  DOCTOR: {
    title: 'Doctor Dashboard',
    items: [
      { to: '/doctor', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/doctor/appointments', label: 'Appointments', icon: CalendarDays },
      { to: '/doctor/patients', label: 'Patient Details', icon: Users },
      { to: '/doctor/records', label: 'Medical Records', icon: ClipboardList },
      { to: '/doctor/profile', label: 'My Profile', icon: Stethoscope },
    ],
  },
  ADMIN: {
    title: 'Admin Dashboard',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/patients', label: 'Patient Management', icon: Users },
      { to: '/admin/doctors', label: 'Doctor Management', icon: Stethoscope },
      { to: '/admin/appointments', label: 'Appointment Management', icon: CalendarDays },
      { to: '/admin/payments', label: 'Payment Management', icon: CreditCard },
      { to: '/admin/revenue', label: 'Revenue Reports', icon: BarChart3 },
      { to: '/admin/donors', label: 'Blood Donor Management', icon: Droplets },
      { to: '/admin/settings', label: 'System Settings', icon: Settings },
    ],
  },
};

/** Sidebar shell for the three role dashboards. */
export function DashboardLayout({ children }) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!profile) return null;
  const nav = NAV_BY_ROLE[profile.role];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-3">
        <Logo className="h-12" />
        <p className="mt-2 text-sm font-bold text-heading">{nav.title}</p>
        <p className="truncate text-xs text-body/75">Welcome, {profile.fullName}</p>
        <p className="truncate text-xs text-body/60">{profile.email}</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label={`${nav.title} navigation`}>
        {nav.items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-primary text-white' : 'text-heading-2 hover:bg-table-head'
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" aria-hidden />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line px-3 py-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-5 w-5" aria-hidden /> Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 border-r border-line bg-white lg:block">
          {sidebar}
        </aside>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close navigation"
              className="absolute inset-0 bg-heading/50"
              onClick={() => setOpen(false)}
            />
            <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">{sidebar}</aside>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
            <Logo className="h-10" />
            <button
              type="button"
              className="rounded-lg border border-line p-2 text-heading"
              aria-label="Open navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
          </header>
          <main className="px-4 py-6 sm:px-6">{children ?? <Outlet />}</main>
        </div>
      </div>
    </div>
  );
}
