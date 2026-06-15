import { useAuth } from '../context/AuthContext';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { useNotifications } from '../hooks/useNotifications';
import { USERS } from '../types';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export function ProfilePage() {
  const { user, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const { state: notifState, enable, disable } = useNotifications();
  const name = USERS[user!].name;

  function renderNotifControl() {
    switch (notifState) {
      case 'unsupported':
        return <span className="muted">Not supported</span>;
      case 'ios-hint':
      case 'denied':
        return null;
      case 'off':
        return (
          <button
            type="button"
            className="toggle"
            onClick={enable}
            aria-label="Enable notifications"
            aria-pressed={false}
          >
            <span className="toggle-thumb" />
          </button>
        );
      case 'on':
        return (
          <button
            type="button"
            className="toggle on"
            onClick={disable}
            aria-label="Disable notifications"
            aria-pressed={true}
          >
            <span className="toggle-thumb" />
          </button>
        );
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Profile</h1>
      </header>

      <div className="profile-card">
        <div className="avatar" aria-hidden="true">
          {name.charAt(0)}
        </div>
        <div>
          <div className="profile-name">{name}</div>
          <div className="muted">Signed in</div>
        </div>
      </div>

      <section className="settings">
        <div className="setting-row">
          <span>Theme</span>
          <div className="segmented" role="group" aria-label="Theme">
            {THEME_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={'seg' + (mode === o.value ? ' active' : '')}
                onClick={() => setMode(o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <span>Notifications</span>
            {notifState === 'ios-hint' && (
              <p className="setting-hint">Add to Home Screen to enable push</p>
            )}
            {notifState === 'denied' && (
              <p className="setting-hint">Allow in browser settings to enable</p>
            )}
          </div>
          {renderNotifControl()}
        </div>
      </section>

      <button className="btn danger full" type="button" onClick={logout}>
        Sign out
      </button>
    </div>
  );
}
