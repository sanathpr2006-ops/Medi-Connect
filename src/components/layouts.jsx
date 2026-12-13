import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  CreditCard,
  Droplets,
  FileHeart,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Stethoscope,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isDemoMode } from '../lib/service';
import { roleHomePath } from '../lib/domain';
import { Logo } from './ui';

export function DemoBanner() {
  if (!isDemoMode) return null;
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:text-sm">
      Demo mode — accounts and data are stored in this browser only. Connect Supabase for
      multi-device accounts (see SUPABASE_SETUP.md).
    </div>
  );
}

/** Header/footer shell for public pages. */
export function PublicLayout() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/#services', label: 'Services' },
    { to: '/contact', label: 'Contact' },
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link to="/" aria-label="MediConnect home" className="shrink-0">
            <Logo className="h-11 sm:h-14" />
          </Link>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
            {links.map((l) => (
              <Link key={l.label} to={l.to} className="font-semibold text-heading-2 hover:text-primary">
                {l.label}
              </Link>
            ))}
            {profile ? (
              <Link to={roleHomePath(profile.role)} className="btn-primary">
                My Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="font-semibold text-heading-2 hover:text-primary">
                  Login
                </Link>
                <Link to="/register" className="btn-primary">
                  Register
                </Link>
              </>
            )}
          </nav>
          <button
            type="button"
            className="rounded-lg border border-line p-2 text-heading md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-line bg-white px-4 py-3 md:hidden" aria-label="Mobile">
            <div className="flex flex-col gap-1">
              {links.map((l) => (
                <Link
                  key={l.label}
                  to={l.to}
                  className="rounded-lg px-3 py-2 font-semibold text-heading-2 hover:bg-table-head"
                  onClick={() => setOpen(false)}
                >
                  {l.label}
                </Link>
              ))}
              {profile ? (
                <Link
                  to={roleHomePath(profile.role)}
                  className="btn-primary mt-2 text-center"
                  onClick={() => setOpen(false)}
                >
                  My Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-lg px-3 py-2 font-semibold text-heading-2 hover:bg-table-head"
                    onClick={() => setOpen(false)}
                  >
                    Login
                  </Link>
                  <Link to="/register" className="btn-primary mt-2 text-center" onClick={() => setOpen(false)}>
                    Register
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
          <div>
            <Logo className="h-12" />
            <p className="mt-3 text-sm text-body/80">
              Connecting Patients, Doctors &amp; Better Healthcare.
            </p>
          </div>
          <nav aria-label="Footer">
            <h2 className="font-bold text-heading">Quick Links</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link className="hover:text-primary" to="/">Home</Link></li>
              <li><Link className="hover:text-primary" to="/about">About Us</Link></li>
              <li><Link className="hover:text-primary" to="/contact">Contact Us</Link></li>
              <li><Link className="hover:text-primary" to="/login">Login</Link></li>
              <li><Link className="hover:text-primary" to="/register">Register</Link></li>
            </ul>
          </nav>
          <div>
            <h2 className="font-bold text-heading">Services</h2>
            <ul className="mt-3 space-y-2 text-sm text-body/85">
              <li>Appointment booking</li>
              <li>Medical records</li>
              <li>Blood donor directory</li>
              <li>Doctor &amp; patient dashboards</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line px-4 py-4 text-center text-xs text-body/70">
          MediConnect — a healthcare management platform. In an emergency, call your local
          emergency number.
        </div>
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
      <DemoBanner />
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
