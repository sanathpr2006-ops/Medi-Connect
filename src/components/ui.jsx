import { useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { LOGO_SRC } from '../assets/logo';

/** The user's exact MediConnect logo. Never distorted: object-contain. */
export function Logo({ className = 'h-12' }) {
  const width = /(^|\s)w-/.test(className) ? '' : 'w-auto';
  return (
    <img
      src={LOGO_SRC}
      alt="MediConnect logo"
      className={`${className} ${width} object-contain`}
    />
  );
}

export function PageTitle({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-heading">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-body/80">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon, hint }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-table-head text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-body/75">{label}</p>
        <p className="text-2xl font-bold text-heading">{value}</p>
        {hint && <p className="text-xs text-body/65">{hint}</p>}
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  PENDING: 'bg-amber-100 text-amber-900',
  CONFIRMED: 'bg-sky-100 text-sky-900',
  COMPLETED: 'bg-emerald-100 text-emerald-900',
  CANCELLED: 'bg-red-100 text-red-900',
  REJECTED: 'bg-red-100 text-red-900',
  PAID: 'bg-emerald-100 text-emerald-900',
  FAILED: 'bg-red-100 text-red-900',
  REFUNDED: 'bg-violet-100 text-violet-900',
  ACTIVE: 'bg-emerald-100 text-emerald-900',
  INACTIVE: 'bg-gray-200 text-gray-800',
  AVAILABLE: 'bg-emerald-100 text-emerald-900',
  UNAVAILABLE: 'bg-gray-200 text-gray-800',
};

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_STYLES[status] ?? 'bg-table-head text-heading'}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export function Field({ label, htmlFor, children, error }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold text-heading-2">
        {label}
      </label>
      {children}
      {error && (
        <p className="mt-1 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Loading({ label = 'Loading…', className = 'text-heading' }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-14 ${className}`} role="status">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
      <span className="font-medium">{label}</span>
    </div>
  );
}

export function EmptyState({ title, message }) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="text-lg font-semibold text-heading">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-body/75">{message}</p>
    </div>
  );
}

export function ErrorBanner({ message }) {
  return (
    <div
      className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
      role="alert"
    >
      {message}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, label }) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        type="search"
        aria-label={label}
        className="input pl-9"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export function Pagination({ page, pageCount, onPage }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-center gap-3" aria-label="Pagination">
      <button
        type="button"
        className="btn-outline flex items-center gap-1 px-3 py-1.5 text-sm"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
      </button>
      <span className="text-sm text-body/80">
        Page {page} of {pageCount}
      </span>
      <button
        type="button"
        className="btn-outline flex items-center gap-1 px-3 py-1.5 text-sm"
        disabled={page >= pageCount}
        onClick={() => onPage(page + 1)}
      >
        Next <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </nav>
  );
}

export function usePagination(items, pageSize = 10) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageItems = items.slice((safePage - 1) * pageSize, safePage * pageSize);
  return { page: safePage, setPage, pageCount, pageItems };
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-heading/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="card w-full max-w-md p-6">
        <h2 className="text-lg font-bold text-heading">{title}</h2>
        <p className="mt-2 text-sm text-body/85">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={
              danger
                ? 'rounded-[0.625rem] bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-55'
                : 'btn-primary'
            }
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-heading/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="card my-8 w-full max-w-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-heading">{title}</h2>
          <button type="button" className="btn-outline px-3 py-1 text-sm" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Responsive table wrapper: horizontal scroll on small screens. */
export function TableWrap({ children }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }) {
  return (
    <th className="bg-table-head px-4 py-3 font-semibold whitespace-nowrap text-heading">
      {children}
    </th>
  );
}

export function Td({ children, className = '' }) {
  return <td className={`border-t border-line px-4 py-3 align-top ${className}`}>{children}</td>;
}
