import { useLocale } from '../locales/LocaleContext.jsx';

export default function ApiFeedback({ loading, error, loadingLabel, errorLabel, onRetry }) {
  const { t } = useLocale();
  if (loading) return <div className="api-feedback" role="status">{loadingLabel}</div>;
  if (!error) return null;
  return (
    <div className="api-feedback api-error" role="alert">
      <span>{errorLabel} {error.message}</span>
      {onRetry && <button className="button button-outline" type="button" onClick={onRetry}>{t('Retry')}</button>}
    </div>
  );
}
