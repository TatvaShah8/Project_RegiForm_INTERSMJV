"use client";

import { useEffect, useRef } from 'react';
import { useAppState, type ViewId } from "@/components/new-ui/useAppState";
import { UiIcon } from "@/components/new-ui/Icons";

export function Header({ onOpenMore }: { onOpenMore: () => void }) {
  const { navigate, player } = useAppState();

  const firstName = player
    ? player.firstName?.trim() || player.name.split(/\s+/).filter(Boolean)[0] || 'ID'
    : '';

  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="header-left">
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenMore}
            aria-label="More pages and options"
          >
            <UiIcon name="menu" size={18} />
            <span className="sr-only">More</span>
          </button>

          <button
            type="button"
            className="brand"
            onClick={() => navigate('home')}
            aria-label="SMJV YOUTH FESTIVAL 2026 Home"
          >
            <img
              className="brand-crest"
              src="/assets/inter-smjv-logo.jpg"
              alt="SMJV Youth Festival 2026"
              width={38}
              height={38}
            />
          </button>
        </div>

        <div className="header-tools">
          <button
            type="button"
            className="icon-btn profile-pill-btn"
            onClick={() => navigate(player ? 'dashboard' : 'login')}
            aria-label={player ? `Open dashboard for ${player.name}` : 'Log in'}
          >
            {player?.photo ? (
              <img
                src={player.photo}
                alt={firstName}
                width={22}
                height={22}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '9999px',
                  objectFit: 'cover',
                  flexShrink: 0,
                }}
              />
            ) : (
              <UiIcon name="user" size={18} />
            )}
            <span>{player ? firstName : 'Log in'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function MobileTabbar() {
  const { view, navigate } = useAppState();
  const tabs: { id: ViewId; label: string; icon: 'home' | 'play' | 'calendar' | 'table' }[] = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'live', label: 'Live', icon: 'play' },
    { id: 'fixtures', label: 'Fixtures', icon: 'calendar' },
    { id: 'table', label: 'Table', icon: 'table' },
  ];

  return (
    <nav className="mobile-tabbar" aria-label="Primary mobile tabs">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="mobile-tab"
          aria-current={view === tab.id ? 'page' : undefined}
          onClick={() => navigate(tab.id)}
        >
          <UiIcon name={tab.icon} size={20} />
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function DesktopLeftRail() {
  const { view, navigate } = useAppState();
  const tabs: { id: ViewId; label: string; icon: 'home' | 'play' | 'calendar' | 'table' | 'trophy' | 'info' }[] = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'live', label: 'Live scores', icon: 'play' },
    { id: 'fixtures', label: 'Fixtures', icon: 'calendar' },
    { id: 'table', label: 'Standings', icon: 'table' },
    { id: 'sports', label: 'Sports', icon: 'trophy' },
    { id: 'about', label: 'About', icon: 'info' },
  ];

  return (
    <nav className="desktop-left-rail" aria-label="Quick navigation">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="desktop-rail-btn"
          aria-label={tab.label}
          title={tab.label}
          aria-current={view === tab.id || (tab.id === 'sports' && view === 'sport-detail') ? 'page' : undefined}
          onClick={() => navigate(tab.id)}
        >
          <UiIcon name={tab.icon} size={22} />
          <span className="sr-only">{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navigate, player, theme, toggleTheme } = useAppState();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    } else if (!open && el.open) {
      if (typeof el.close === 'function') el.close();
      else el.removeAttribute('open');
    }
  }, [open]);

  const goAndClose = (v: ViewId) => {
    onClose();
    navigate(v);
  };

  const items: { id: ViewId; title: string; sub: string }[] = [
    { id: 'sports', title: 'Sports & Boys/Girls', sub: 'Switch category & view 11 sports' },
    { id: 'rules', title: 'Rule books', sub: 'Boys PDF & sport rules' },
    { id: 'venues', title: 'Venues and stay', sub: 'Venue codes from the schedule' },
    { id: 'meals', title: 'Meals', sub: 'Meal timing notice' },
    { id: 'explore', title: 'Explore Vadodara', sub: 'Local landmarks' },
    { id: 'about', title: 'About Us', sub: 'Festival overview, branches & rhythm' },
    { id: 'contact', title: 'Contact & FAQ', sub: 'Desks & 112 emergency' },
    { id: 'updates', title: 'Updates', sub: 'System & schedule notices' },
    { id: 'styleguide', title: 'Style guide', sub: 'Light & dark tokens, crest & type' },
    { id: 'register', title: 'Register', sub: 'Create local player ID' },
    { id: player ? 'dashboard' : 'login', title: player ? 'Player dashboard' : 'Log in', sub: player ? player.gr : 'Local device sign-in' },
  ];

  return (
    <dialog
      ref={dialogRef}
      className="sheet-dialog"
      aria-label="More tournament pages"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <p className="eyebrow">SMJV YOUTH FESTIVAL 2026</p>
          <h2 className="h2-section">All sections</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            style={{ padding: '0 12px', fontSize: '13px', fontWeight: 700 }}
          >
            <UiIcon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close menu">
            <UiIcon name="close" size={20} />
          </button>
        </div>
      </div>

      <div className="more-grid">
        {items.map((item) => (
          <button key={item.id} type="button" className="more-item" onClick={() => goAndClose(item.id)}>
            <strong style={{ fontSize: '14px' }}>{item.title}</strong>
            <span className="caption">{item.sub}</span>
          </button>
        ))}
      </div>
    </dialog>
  );
}

export function Footer() {
  const { navigate } = useAppState();
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <strong style={{ fontSize: '14px', fontWeight: 800 }}>SMJV YOUTH FESTIVAL 2026 · Vadodara</strong>
          <p className="caption" style={{ margin: '4px 0 0' }}>
            24-26 December 2026 · Three days. Eleven sports. Boys and Girls tournaments.
          </p>
        </div>
        <div className="footer-links">
          <button type="button" className="btn btn-card btn-sm" onClick={() => navigate('fixtures')}>
            Fixtures
          </button>
          <button type="button" className="btn btn-card btn-sm" onClick={() => navigate('rules')}>
            Rules
          </button>
          <button type="button" className="btn btn-card btn-sm" onClick={() => navigate('sports')}>
            Sports
          </button>
          <button type="button" className="btn btn-card btn-sm" onClick={() => navigate('about')}>
            About
          </button>
          <button type="button" className="btn btn-card btn-sm" onClick={() => navigate('contact')}>
            Contact
          </button>
          <button type="button" className="btn btn-card btn-sm" onClick={() => navigate('styleguide')}>
            Style guide
          </button>
        </div>
      </div>
    </footer>
  );
}
