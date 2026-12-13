import { useMemo } from 'react';
import { BadgeIndianRupee, CircleAlert, Clock, RotateCcw } from 'lucide-react';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { formatDate, formatMoney, todayISO } from '../../lib/domain';
import { aggregateStats } from '../../services/coreEngine';
import { EmptyState, ErrorBanner, Loading, PageTitle, StatCard, StatusBadge, TableWrap, Td, Th, } from '../../components/ui';
function monthLabel(yyyyMm) {
    const [y, m] = yyyyMm.split('-').map(Number);
    if (!y || !m)
        return yyyyMm;
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
    });
}
export default function RevenueReports() {
    const { data, loading, error } = useAsync(async () => {
        const payments = await dataService.listPayments();
        // Aggregation runs in the Rust core engine (WebAssembly), with an
        // identical JavaScript fallback when WASM is unavailable.
        const stats = await aggregateStats({ payments, appointments: [], today: todayISO() });
        return { payments, stats };
    });
    const payments = data?.payments;
    const byDoctor = useMemo(() => (data?.stats.revenueByDoctor ?? []).map((row) => ({
        doctorName: row.key,
        collected: row.collected,
        paidCount: row.paidCount,
        pending: row.pending,
    })), [data]);
    const byMonth = useMemo(() => [...(data?.stats.revenueByMonth ?? [])]
        .reverse()
        .map((row) => ({
            month: row.key,
            label: monthLabel(row.key),
            collected: row.collected,
            paidCount: row.paidCount,
        })), [data]);
    const recentPaid = useMemo(() => (payments ?? [])
        .filter((p) => p.status === 'PAID')
        .sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt))
        .slice(0, 10), [payments]);
    if (loading)
        return <Loading label="Loading revenue reports…"/>;
    const summary = data?.stats.revenue ?? { collected: 0, pending: 0, failed: 0, refunded: 0, paidCount: 0 };
    const hasPayments = (payments ?? []).length > 0;
    return (<div>
      <PageTitle title="Revenue Reports" subtitle="Collected revenue from consultation fees. Only payments marked Paid count as revenue."/>
      {error && <ErrorBanner message={error}/>}

      <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">
        Payment records are managed manually — no payment gateway is connected. Only records
        marked Paid are counted as collected revenue; Pending, Failed and Refunded amounts are
        shown separately and never added to revenue.
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected Revenue (Paid)" value={formatMoney(summary.collected)} icon={<BadgeIndianRupee className="h-6 w-6" aria-hidden/>} hint={`${summary.paidCount} paid payment${summary.paidCount === 1 ? '' : 's'}`}/>
        <StatCard label="Pending Amount" value={formatMoney(summary.pending)} icon={<Clock className="h-6 w-6" aria-hidden/>} hint="Not counted as revenue"/>
        <StatCard label="Failed Amount" value={formatMoney(summary.failed)} icon={<CircleAlert className="h-6 w-6" aria-hidden/>} hint="Not counted as revenue"/>
        <StatCard label="Refunded Amount" value={formatMoney(summary.refunded)} icon={<RotateCcw className="h-6 w-6" aria-hidden/>} hint="Not counted as revenue"/>
      </div>

      {!hasPayments ? (<div className="mt-6">
          <EmptyState title="No payment records yet" message="Revenue reports will appear here once appointments create payment records."/>
        </div>) : (<>
          <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Revenue by Doctor</h2>
          {byDoctor.length === 0 ? (<EmptyState title="No doctor revenue yet" message="No payment records exist for any doctor."/>) : (<TableWrap>
              <thead>
                <tr>
                  <Th>Doctor</Th><Th>Collected (Paid)</Th>
                  <Th>Paid Payments</Th><Th>Pending Amount</Th>
                </tr>
              </thead>
              <tbody>
                {byDoctor.map((row) => (<tr key={row.doctorName}>
                    <Td className="font-medium text-heading">{row.doctorName}</Td>
                    <Td className="whitespace-nowrap font-medium">{formatMoney(row.collected)}</Td>
                    <Td>{row.paidCount}</Td>
                    <Td className="whitespace-nowrap">{formatMoney(row.pending)}</Td>
                  </tr>))}
              </tbody>
            </TableWrap>)}

          <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Revenue by Month</h2>
          {byMonth.length === 0 ? (<EmptyState title="No paid payments yet" message="Monthly revenue appears once a payment record is marked Paid."/>) : (<TableWrap>
              <thead>
                <tr><Th>Month</Th><Th>Collected (Paid)</Th><Th>Paid Payments</Th></tr>
              </thead>
              <tbody>
                {byMonth.map((row) => (<tr key={row.month}>
                    <Td className="font-medium text-heading">{row.label}</Td>
                    <Td className="whitespace-nowrap font-medium">{formatMoney(row.collected)}</Td>
                    <Td>{row.paidCount}</Td>
                  </tr>))}
              </tbody>
            </TableWrap>)}

          <h2 className="mt-8 mb-3 text-lg font-bold text-heading">Recent Paid Payments</h2>
          {recentPaid.length === 0 ? (<EmptyState title="No paid payments yet" message="Payments marked Paid will be listed here, most recent first."/>) : (<TableWrap>
              <thead>
                <tr>
                  <Th>Payment ID</Th><Th>Patient</Th><Th>Doctor</Th>
                  <Th>Paid On</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {recentPaid.map((p) => (<tr key={p.paymentId}>
                    <Td className="font-mono text-xs">{p.paymentId.slice(0, 8)}</Td>
                    <Td className="font-medium text-heading">{p.patientName}</Td>
                    <Td>{p.doctorName}</Td>
                    <Td className="whitespace-nowrap">
                      {formatDate((p.paidAt ?? p.createdAt).slice(0, 10))}
                    </Td>
                    <Td className="whitespace-nowrap font-medium">{formatMoney(p.amount)}</Td>
                    <Td>{p.method || '—'}</Td>
                    <Td><StatusBadge status={p.status}/></Td>
                  </tr>))}
              </tbody>
            </TableWrap>)}
        </>)}
    </div>);
}
