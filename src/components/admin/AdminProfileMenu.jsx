import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { getCurrentUser, logoutUser } from '../../services/userService.js';

export default function AdminProfileMenu() {
  const { language, setLanguage, t } = useLocale();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getCurrentUser({ signal: controller.signal })
      .then(setProfile)
      .catch((error) => {
        if (error.name !== 'AbortError') console.error('Could not load the signed-in user profile.', error);
      });
    return () => controller.abort();
  }, []);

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

  const nameParts = [profile?.firstName, profile?.lastName]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part) => part.trim());
  const displayName = nameParts.join(' ') || profile?.loginName?.trim() || profile?.email?.split('@')[0] || t('Administrator');
  const nameWords = displayName.split(/\s+/).filter(Boolean);
  const initials = nameWords.length > 1
    ? nameWords.slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase()
    : Array.from(displayName).slice(0, 2).join('').toUpperCase();

  return (
    <div className="profile-menu-wrap" ref={ref}>
      <button className="profile-trigger" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="avatar">{initials}</span><span className="profile-copy"><b>{displayName}</b><small>{t(profile?.role || 'Administrator')}</small></span><ChevronDown size={15} />
      </button>
      {open && <div className="profile-dropdown"><Link to="/admin/users/1001" onClick={() => setOpen(false)}><UserRound size={16} /> {t('Profile')}</Link><label className="profile-language"><span>{t('Language')}</span><select aria-label={t('Select language')} value={language} onChange={(event) => setLanguage(event.target.value)}><option value="mr">{t('Marathi')}</option><option value="en">{t('English')}</option></select></label><Link to="/login" onClick={() => { logoutUser(); setOpen(false); }}><LogOut size={16} /> {t('Logout')}</Link></div>}
    </div>
  );
}
