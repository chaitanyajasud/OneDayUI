import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { confirmCashPayment, listPayments, refundPayment } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';
import { PageHeading, StatusBadge } from './AdminShared.jsx';

export default function PaymentQueue() {
  const { t } = useLocale();
  const [status, setStatus] = useState('1');
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listPayments({ paymentStatus: Number(status), signal: controller.signal })
      .then(setPayments)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [status, reloadKey]);

  async function runAction(payment, action) {
    setBusyId(payment.paymentId);
    setError(null);
    try {
      if (action === 'confirm') await confirmCashPayment(payment.paymentId);
      else await refundPayment(payment.paymentId);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusyId('');
    }
  }

  return <>
    <PageHeading title="Payments" description="Review pending payments and confirmed collections." />
    <div className="data-toolbar"><label className="field">{t('Payment status')}<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="1">{t('Pending')}</option><option value="2">{t('Successful')}</option><option value="3">{t('Failed')}</option><option value="4">{t('Refunded')}</option></select></label></div>
    <ApiFeedback loading={loading} error={error} loadingLabel={t('Loading payments...')} errorLabel={t('Could not load payments:')} onRetry={() => setReloadKey((key) => key + 1)} />
    {!loading && !error && <section className="panel data-panel"><div className="table-scroll"><table><thead><tr><th>{t('Order')}</th><th>{t('Customer')}</th><th>{t('Amount')}</th><th>{t('Payment method')}</th><th>{t('Status')}</th><th>{t('Actions')}</th></tr></thead><tbody>
      {payments.map((payment) => <tr key={payment.paymentId}><td>{payment.orderId ?? '—'}</td><td>{payment.customerId}</td><td className="table-strong">{formatCurrency(payment.amount)}</td><td>{t(payment.paymentMethod)}</td><td><StatusBadge tone={payment.paymentStatus === 'Successful' ? 'good' : 'pending'}>{t(payment.paymentStatus)}</StatusBadge></td><td><div className="row-actions">
        {payment.paymentStatus === 'Pending' && payment.paymentMethod === 'Cash' && <button className="icon-button small-icon" type="button" title={t('Confirm cash received')} aria-label={t('Confirm cash received')} disabled={busyId === payment.paymentId} onClick={() => runAction(payment, 'confirm')}><Check size={16} /></button>}
        {payment.paymentStatus === 'Successful' && <button className="icon-button small-icon" type="button" title={t('Refund payment')} aria-label={t('Refund payment')} disabled={busyId === payment.paymentId} onClick={() => runAction(payment, 'refund')}><RotateCcw size={16} /></button>}
        {payment.paymentStatus === 'Pending' && payment.paymentMethod === 'Online' && <span>{t('Gateway verification required')}</span>}
      </div></td></tr>)}
      {!payments.length && <tr><td colSpan="6">{t('No payments found.')}</td></tr>}
    </tbody></table></div></section>}
  </>;
}