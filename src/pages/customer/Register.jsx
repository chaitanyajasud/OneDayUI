import { useState } from 'react';
import { ArrowRight, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { registerUser } from '../../services/userService.js';
import './Login.css';

export default function Register() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await registerUser({
        firstName: form.get('firstName'),
        lastName: form.get('lastName'),
        email: form.get('email'),
        phoneNumber: form.get('phoneNumber'),
        password: form.get('password'),
      });
      navigate('/login', { state: { registrationComplete: true } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return <section className="login-page"><div className="login-heading"><span className="empty-icon"><UserPlus size={22} /></span><span className="eyebrow">{t('JOIN THE MARKET')}</span><h1>{t('Create your account')}</h1><p>{t('A few details and you’re ready to shop.')}</p></div><form className="panel login-form" onSubmit={submit}><label className="field">{t('First name')}<input name="firstName" autoComplete="given-name" required /></label><label className="field">{t('Last name')}<input name="lastName" autoComplete="family-name" required /></label><label className="field">{t('Email address')}<input name="email" type="email" autoComplete="email" required /></label><label className="field">{t('Phone number')}<input name="phoneNumber" type="tel" autoComplete="tel" /></label><label className="field">{t('Password')}<input name="password" type="password" minLength="8" maxLength="72" autoComplete="new-password" required /></label>{error && <div className="form-error" role="alert">{error}</div>}<button className="button button-dark checkout-button" type="submit" disabled={submitting}>{submitting ? t('Creating account...') : t('Create account')} <ArrowRight size={16} /></button><p>{t('Already have an account?')} <Link to="/login">{t('Sign in')}</Link></p></form></section>;
}