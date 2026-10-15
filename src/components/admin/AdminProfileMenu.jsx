import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { logoutUser } from '../../services/userService.js';

export default function AdminProfileMenu() {
  const { language, setLanguage, t } = useLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    function closeOutside(event) { if (!ref.current?.contains(event.target)) setOpen(false); }
    function closeOnEscape(event) { if (event.key === 'Escape') setOpen(false); }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <div className="profile-menu-wrap" ref={ref}>
      <button className="profile-trigger" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="avatar">JS</span><span className="profile-copy"><b>Jordan Smith</b><small>{t('Administrator')}</small></span><ChevronDown size={15} />
      </button>
      {open && <div className="profile-dropdown"><Link to="/admin/users/1001" onClick={() => setOpen(false)}><UserRound size={16} /> {t('Profile')}</Link><label className="profile-language"><span>{t('Language')}</span><select aria-label={t('Select language')} value={language} onChange={(event) => setLanguage(event.target.value)}><option value="mr">{t('Marathi')}</option><option value="en">{t('English')}</option></select></label><Link to="/login" onClick={() => { logoutUser(); setOpen(false); }}><LogOut size={16} /> {t('Logout')}</Link></div>}
    </div>
  );
}
