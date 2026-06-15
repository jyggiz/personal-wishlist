import { NavLink } from 'react-router-dom';

const tabs = [
  { to: '/', label: 'My list', icon: '🎁', end: true },
  { to: '/partner', label: 'Partner', icon: '💝', end: false },
  { to: '/add', label: 'Add', icon: '＋', end: false },
  { to: '/profile', label: 'Profile', icon: '👤', end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Primary">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
        >
          <span className="nav-icon" aria-hidden="true">
            {t.icon}
          </span>
          <span className="nav-label">{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
