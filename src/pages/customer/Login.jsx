import { useState } from 'react';
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { loginUser } from '../../services/userService.js';
import './Login.css';

export default function Login() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loginAsAdmin, setLoginAsAdmin] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const values = new FormData(event.currentTarget);
    try {
      await loginUser({
        loginName: values.get('loginName'),
        password: values.get('password'),
        role: loginAsAdmin ? 'Admin' : 'User',
      });
      navigate(loginAsAdmin ? '/admin/dashboard' : '/');
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  return <section className="login-page">
    <div className="login-heading">
      <span className="empty-icon"><LockKeyhole size={22} /></span>
      <span className="eyebrow">{t('GOOD FOOD, GROWN CLOSE')}</span>
      <h1>{t('Welcome back')}</h1>
      <p>{t('Sign in to your RetailShop account.')}</p>
    </div>
    <form className="panel login-form" onSubmit={handleSubmit}>
      <label className="field">{t('Login name')}<input name="loginName" type="text" required autoComplete="username" /></label>
      <label className="field">{t('Password')}<input name="password" type="password" required autoComplete="current-password" /></label>
      <label className="login-role-option">
        <input type="checkbox" checked={loginAsAdmin} onChange={(event) => setLoginAsAdmin(event.target.checked)} />
        <span className="login-role-icon"><ShieldCheck size={17} /></span>
        <span><b>{t('Login as admin')}</b><small>{t('Open the store administration portal')}</small></span>
      </label>
      {error && <div className="form-error" role="alert">{error.message}</div>}
      <button className="button button-dark checkout-button" type="submit" disabled={submitting}>
        {submitting ? t('Signing in...') : t('Sign in')} <ArrowRight size={16} />
      </button>
      <p>{t('New to RetailShop?')} <Link to="/register">{t('Create an account')}</Link></p>
    </form>
  </section>;
}
