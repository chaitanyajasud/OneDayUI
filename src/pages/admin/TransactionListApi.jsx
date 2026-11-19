import { useEffect, useState } from 'react';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { listTransactions } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';
import { PageHeading } from './AdminShared.jsx';

export default function TransactionListApi() {
  const { t } = useLocale();
  const [filters, setFilters] = useState({ paymentMethod: '', paymentStatus: '', transactionType: '' });
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    listTransactions({ ...query, page: 1, pageSize: 100 }, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters, reloadKey]);

  function setFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  return <>
    <PageHeading title="Transactions" description="Customer ledger entries and payment history." />
    <div className="data-toolbar">
      <label className="field">{t('Payment method')}<select value={filters.paymentMethod} onChange={(event) => setFilter('paymentMethod', event.target.value)}><option value="">{t('All methods')}</option><option value="Cash">{t('Cash')}</option><option value="Online">{t('Online')}</option></select></label>
      <label className="field">{t('Payment status')}<select value={filters.paymentStatus} onChange={(event) => setFilter('paymentStatus', event.target.value)}><option value="">{t('All statuses')}</option><option value="1">{t('Pending')}</option><option value="2">{t('Successful')}</option><option value="3">{t('Failed')}</option><option value="4">{t('Refunded')}</option></select></label>
      <label className="field">{t('Transaction type')}<select value={filters.transactionType} onChange={(event) => setFilter('transactionType', event.target.value)}><option value="">{t('All types')}</option><option value="1">{t('Credit sale')}</option><option value="2">{t('Payment received')}</option><option value="3">{t('Refund')}</option><option value="4">{t('Adjustment')}</option></select></label>
    </div>
    <ApiFeedback loading={loading} error={error} loadingLabel={t('Loading transactions...')} errorLabel={t('Could not load transactions:')} onRetry={() => setReloadKey((key) => key + 1)} />
    {!loading && !error && <section className="panel data-panel"><div className="table-scroll"><table><thead><tr><th>{t('Date')}</th><th>{t('Customer')}</th><th>{t('Type')}</th><th>{t('Method')}</th><th>{t('Status')}</th><th>{t('Debit')}</th><th>{t('Credit')}</th><th>{t('Description')}</th></tr></thead><tbody>
      {result.items.map((row) => <tr key={row.transactionId}><td>{new Date(row.createdAt).toLocaleString()}</td><td>{row.customerId ?? '—'}</td><td>{t(['', 'Credit sale', 'Payment received', 'Refund', 'Adjustment'][row.transactionType] ?? 'Payment')}</td><td>{row.paymentMethod ? t(row.paymentMethod) : '—'}</td><td>{row.paymentStatus ? t(row.paymentStatus) : '—'}</td><td>{formatCurrency(row.debit)}</td><td>{formatCurrency(row.credit)}</td><td>{row.description}</td></tr>)}
      {!result.items.length && <tr><td colSpan="8">{t('No transactions found.')}</td></tr>}
    </tbody></table></div><p className="table-count">{t('{count} transactions', { count: result.total })}</p></section>}
  </>;
}