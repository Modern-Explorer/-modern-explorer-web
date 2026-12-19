import { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useBooking } from '../context/BookingContext';
import rawLinks from '../data/navLinks.json';
import { trackEvent } from '../utils/track';

type NavItem = { to: string; label: string } | { href: string; label: string };
type RawLink = { href: string; label: string; external?: boolean };
const links: NavItem[] = (rawLinks as RawLink[]).map(l =>
  l.external ? { href: l.href, label: l.label } : { to: l.href, label: l.label }
);

// Membership Login is a separate action button, not in the main links list,
// to keep the nav uncluttered while giving it visual separation.
const MEMBERSHIP_LINK = { to: '/membership', label: 'Member Login' };

export default function Navbar() {
  const { open: openBooking } = useBooking();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
      background: scrolled ? 'var(--bg-nav)' : 'transparent',
      borderBottom: scrolled ? '1px solid var(--border)' : '1px solid transparent',
      backdropFilter: scrolled ? 'blur(12px)' : 'none',
      transition: 'all 0.3s ease',
    }}>
      <div className="container nav-bar-inner" style={{ display: 'flex', alignItems: 'center', height: 72, gap: 32 }}>
        <Link to="/" style={{ flexShrink: 0 }}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <picture>
            <source srcSet="/assets/images/content/Logo/me-logo-nav.webp" type="image/webp" />
            <img
              src="/assets/images/content/Logo/ME Logo Draft 5.png"
              alt="Modern Explorer"
              width={60}
              height={40}
              style={{ height: 40, width: 'auto', objectFit: 'contain' }}
            />
          </picture>
        </Link>

        <div style={{ display: 'flex', gap: 4, flex: 1, alignItems: 'center' }} className="nav-links-desktop">
          {links.map(l => (
            'href' in l ? (
              <a
                key={l.href}
                href={l.href}
                style={{
                  padding: '6px 14px',
                  fontFamily: 'var(--font-heading)',
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  borderRadius: 3,
                  transition: 'color 0.15s',
                  position: 'relative',
                }}
              >
                {l.label}
              </a>
            ) : (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                onClick={l.to === '/' ? () => window.scrollTo({ top: 0, behavior: 'smooth' }) : undefined}
                style={({ isActive }) => ({
                  padding: '6px 14px',
                  fontFamily: 'var(--font-heading)',
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                  borderRadius: 3,
                  transition: 'color 0.15s',
                  position: 'relative',
                })}
              >
                {({ isActive }) => (
                  <>
                    {l.label}
                    {isActive && <span className="nav-active-line" />}
                  </>
                )}
              </NavLink>
            )
          ))}
        </div>

        <NavLink
          to={MEMBERSHIP_LINK.to}
          className="nav-desktop-btn"
          style={({ isActive }) => ({
            flexShrink: 0,
            padding: '6px 13px',
            fontFamily: 'var(--font-heading)',
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: isActive ? 'var(--accent)' : 'var(--text-muted)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            transition: 'color 0.15s, border-color 0.15s',
          })}
        >
          {MEMBERSHIP_LINK.label}
        </NavLink>

        <button
          onClick={openBooking}
          className="btn btn-primary nav-desktop-btn"
          style={{ flexShrink: 0, padding: '10px 22px', fontSize: 13 }}
        >
          Book a Tour
        </button>

        {/* Compact always-visible mobile CTA; same flow as the desktop button. Hidden ≥768px via CSS
            (no JS breakpoint → no hydration mismatch). */}
        <button
          onClick={() => { trackEvent('book_tour_tap', { location: 'mobile_header' }); openBooking(); }}
          className="nav-mobile-book"
          style={{
            display: 'none', flexShrink: 0, alignItems: 'center', justifyContent: 'center',
            minHeight: 48, padding: '0 14px', whiteSpace: 'nowrap',
            fontFamily: 'var(--font-heading)', fontSize: 12, fontWeight: 700,
            letterSpacing: '0.08em', textTransform: 'uppercase',
            color: 'var(--bg, #000)', background: 'var(--accent)', borderRadius: 999,
          }}
        >
          Book Tour
        </button>

        <button
          aria-label="Toggle menu"
          onClick={() => setOpen(o => !o)}
          style={{ display: 'none', color: 'var(--text)', fontSize: 24, padding: 4 }}
          className="nav-hamburger"
        >
          {open ? '✕' : '☰'}
        </button>
      </div>

      {open && (
        <div style={{
          background: 'var(--bg-nav)',
          borderTop: '1px solid var(--border)',
          padding: '16px 24px 24px',
          backdropFilter: 'blur(12px)',
        }}>
          {links.map(l => (
            'href' in l ? (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                style={{
                  display: 'block',
                  padding: '12px 0',
                  fontFamily: 'var(--font-heading)',
                  fontSize: 16,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: 'var(--text)',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                {l.label}
              </a>
            ) : (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                onClick={() => setOpen(false)}
                style={({ isActive }) => ({
                  display: 'block',
                  padding: '12px 0',
                  fontFamily: 'var(--font-heading)',
                  fontSize: 16,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: isActive ? 'var(--accent)' : 'var(--text)',
                  borderBottom: '1px solid var(--border)',
                })}
              >
                {l.label}
              </NavLink>
            )
          ))}
          <NavLink
            to={MEMBERSHIP_LINK.to}
            onClick={() => setOpen(false)}
            style={({ isActive }) => ({
              display: 'block',
              padding: '12px 0',
              fontFamily: 'var(--font-heading)',
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: isActive ? 'var(--accent)' : 'var(--text)',
              borderBottom: '1px solid var(--border)',
            })}
          >
            {MEMBERSHIP_LINK.label}
          </NavLink>
          <button
            onClick={() => { openBooking(); setOpen(false); }}
            className="btn btn-primary"
            style={{ marginTop: 20, width: '100%', justifyContent: 'center' }}
          >
            Book a Tour
          </button>
        </div>
      )}

      <style>{`
        @media (max-width: 767px) {
          .nav-links-desktop { display: none !important; }
          .nav-desktop-btn   { display: none !important; }
          .nav-mobile-book   { display: inline-flex !important; margin-left: auto; }
          .nav-hamburger     { display: flex !important; min-width: 48px; min-height: 48px; align-items: center; justify-content: center; }
          .nav-bar-inner     { gap: 10px !important; }
        }
        @media (min-width: 768px) {
          .nav-links-desktop { display: flex !important; }
          .nav-hamburger     { display: none !important; }
          .nav-mobile-book   { display: none !important; }
        }
      `}</style>
    </nav>
  );
}
