import { useEffect, useState } from 'react';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { listCustomerTransactions } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';

export default function TransactionsApi() {
  const { t } = useLocale();
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listCustomerTransactions({ page: 1, pageSize: 100 }, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [reloadKey]);

  return <section className="catalog-page">
    <div className="catalog-heading"><div><span className="eyebrow">{t('ACCOUNT ACTIVITY')}</span><h1>{t('Transaction history')}</h1></div></div>
    <ApiFeedback loading={loading} error={error} loadingLabel={t('Loading transactions...')} errorLabel={t('Could not load transactions:')} onRetry={() => setReloadKey((key) => key + 1)} />
    {!loading && !error && <section className="panel data-panel"><div className="table-scroll"><table>
      <thead><tr><th>{t('Date')}</th><th>{t('Type')}</th><th>{t('Payment')}</th><th>{t('Status')}</th><th>{t('Debit')}</th><th>{t('Credit')}</th></tr></thead>
      <tbody>{result.items.map((row) => <tr key={row.transactionId}>
        <td>{new Date(row.createdAt).toLocaleString()}</td>
        <td>{t(['', 'Credit sale', 'Payment received', 'Refund', 'Adjustment'][row.transactionType] ?? 'Payment')}</td>
        <td>{row.paymentMethod ? t(row.paymentMethod) : '—'}</td>
        <td>{row.paymentStatus ? t(row.paymentStatus) : '—'}</td>
        <td>{formatCurrency(row.debit)}</td>
        <td>{formatCurrency(row.credit)}</td>
      </tr>)}{!result.items.length && <tr><td colSpan="6">{t('No transactions found.')}</td></tr>}</tbody>
    </table></div></section>}
  </section>;
}