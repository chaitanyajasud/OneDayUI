import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { getCurrentUser } from '../../services/userService.js';
import { getCustomerBalance } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';

export default function AccountApi() {
  const { t } = useLocale();
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getCurrentUser({ signal: controller.signal }), getCustomerBalance(undefined, { signal: controller.signal })])
      .then(([profile, customerBalance]) => { setAccount(profile); setBalance(customerBalance); })
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  return <section className="account-page"><div className="catalog-heading"><div><span className="eyebrow">{t('YOUR ACCOUNT')}</span><h1>{account ? t('Welcome back, {name}', { name: account.firstName }) : t('Account')}</h1></div></div><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading account...')} errorLabel={t('Could not load account:')} />{account && <div className="account-layout"><section className="panel account-card"><span className="large-avatar">{`${account.firstName[0] ?? ''}${account.lastName[0] ?? ''}`}</span><h2>{account.firstName} {account.lastName}</h2><p>{account.email}</p><p>{account.loginName}</p></section><div className="account-links"><Link className="account-link panel" to="/orders"><span><b>{t('My orders')}</b><small>{t('Track deliveries and find past orders')}</small></span></Link><article className="account-link panel"><span><b>{t('Outstanding balance')}</b><small>{formatCurrency(balance?.outstanding ?? 0)}</small></span></article><Link className="account-link panel" to="/transactions"><span><b>{t('Transaction history')}</b><small>{t('View payments and account activity')}</small></span></Link></div></div>}</section>;
}