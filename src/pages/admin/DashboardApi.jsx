import { useEffect, useState } from 'react';
import { DollarSign, RefreshCw, Wallet } from 'lucide-react';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { getDashboardSummary } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';
import { PageHeading, StatCard } from './AdminShared.jsx';

export default function DashboardApi() {
  const { t } = useLocale();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    setSummary(null);
    getDashboardSummary({}, { signal: controller.signal })
      .then((result) => { if (active) setSummary(result); })
      .catch((requestError) => {
        if (active && requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  return <>
    <PageHeading title="Financial summary" description="Ledger-backed sales, collections, credit, and refunds." />
    <ApiFeedback loading={loading} error={error} loadingLabel={t('Loading dashboard...')} errorLabel={t('Could not load dashboard:')} onRetry={() => setReloadKey((key) => key + 1)} />
    {summary && <>
      <section className="stat-grid">
        <StatCard label="Total sales" value={formatCurrency(summary.totalSales)} delta={t('Confirmed orders')} icon={DollarSign} />
        <StatCard label="Cash collected" value={formatCurrency(summary.cashCollected)} delta={t('Confirmed receipts')} icon={Wallet} tone="coral" />
        <StatCard label="Online collected" value={formatCurrency(summary.onlineCollected)} delta={t('Verified receipts')} icon={Wallet} tone="blue" />
        <StatCard label="Outstanding customer credit" value={formatCurrency(summary.outstandingCustomerCredit)} delta={t('Debit less credit')} icon={RefreshCw} tone="yellow" />
      </section>
      <section className="panel data-panel"><div className="table-scroll"><table><tbody>
        <tr><th>{t('Credit given')}</th><td>{formatCurrency(summary.creditGiven)}</td></tr>
        <tr><th>{t('Credit collected')}</th><td>{formatCurrency(summary.creditCollected)}</td></tr>
        <tr><th>{t('Refund total')}</th><td>{formatCurrency(summary.refundTotal)}</td></tr>
      </tbody></table></div></section>
    </>}
  </>;
}