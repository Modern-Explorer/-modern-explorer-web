import { Link } from 'react-router-dom';
import { useBooking } from '../context/BookingContext';
import { BOOKING_PAUSED } from '../config/booking';

export default function Footer() {
  const { open: openBooking } = useBooking();
  return (
    <footer className="ft" style={{ background: '#080c17', borderTop: '1px solid var(--border)', paddingTop: 64, paddingBottom: 40 }}>
      <div className="container">
        <div className="ft-grid">
          <div className="ft-brand">
            <picture>
              <source srcSet="/assets/images/content/Logo/me-logo-nav.webp" type="image/webp" />
              <img
                src="/assets/images/content/Logo/ME Logo Draft 5.png"
                alt="Modern Explorer"
                loading="lazy"
                width={72}
                height={48}
                className="ft-logo"
              />
            </picture>
            <p className="ft-blurb">
              Immersive small-group guided tours rooted in Crestone and the San Luis Valley, Colorado. We explore history,
              mystery, and the unexplained—boots on the ground.
            </p>
            <div className="ft-social">
              {[
                { label: 'Instagram', href: 'https://instagram.com/modern._explorer' },
                { label: 'YouTube', href: 'https://www.youtube.com/@ModernExplorer' },
                { label: 'Facebook', href: 'https://www.facebook.com/Modern.Explorer.ME' },
                { label: 'Twitter/X', href: 'https://twitter.com/explorer_modern' },
                { label: 'Reddit', href: 'https://www.reddit.com/r/modernexplorer' },
                { label: 'Spotify', href: 'https://open.spotify.com/show/0sX6pZpCSM7m4nyHRnLjUx' },
              ].map(s => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ft-chip"
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border-accent)'; (e.currentTarget as HTMLElement).style.color = 'var(--accent)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                >
                  {s.label}
                </a>
              ))}
            </div>
          </div>

          <div className="ft-col ft-col-explore">
            <p className="ft-h">Explore</p>
            {[
              { to: '/', label: 'Home', navDup: true },
              { to: '/about', label: 'About Us' },
              { to: '/field-reports', label: 'Field Reports', navDup: true },
              { to: '/upcoming', label: 'Upcoming Tours', navDup: true },
              { to: '/merch', label: 'Merch Store' },
            ].map(l => (
              <Link key={l.to} to={l.to} className={`ft-link${(l as { navDup?: boolean }).navDup ? ' ft-navdup' : ''}`}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >{l.label}</Link>
            ))}
          </div>

          <div className="ft-col ft-col-info">
            <p className="ft-h">Info</p>
            {[
              { to: '/faq', label: 'FAQ' },
              { to: '/what-to-expect', label: 'What to Expect' },
              { to: '/contact', label: 'Contact' },
              { to: '/privacy', label: 'Privacy Policy' },
              { to: '/terms', label: 'Terms of Service' },
              { to: '/data-deletion', label: 'Data Deletion' },
            ].map(l => (
              <Link key={l.to} to={l.to} className={`ft-link${(l as { navDup?: boolean }).navDup ? ' ft-navdup' : ''}`}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >{l.label}</Link>
            ))}
          </div>

          {/* While booking is paused the CTA mirrors the tour cards ("Dates coming soon") and opens
              the same drawer; driven by BOOKING_PAUSED so it flips back automatically. */}
          <div className="ft-cta">
            <p className="ft-h">{BOOKING_PAUSED ? 'Tour Dates' : 'Book Now'}</p>
            <p className="ft-cta-text">
              {BOOKING_PAUSED
                ? <>Dates coming soon — join the list<span className="ft-cta-extra"> or request a private tour</span>.</>
                : 'Ready for your next adventure? Reserve your spot today.'}
            </p>
            <button onClick={openBooking} className="btn btn-primary ft-cta-btn">
              {BOOKING_PAUSED ? 'Join the List' : 'Reserve a Spot'}
            </button>
          </div>
        </div>

        <div className="ft-bottom">
          <div className="ft-bl">
            <a href="https://admin.modernexplorer.me/admin" target="_blank" rel="noopener noreferrer" className="footer-sigil footer-sigil--spin" aria-label="Admin">✦</a>
            <p className="ft-copy">
              © {new Date().getFullYear()} Modern Explorer. All rights reserved.{' '}
              <span className="ft-vcoord">v37.7916-105.5943</span>
            </p>
          </div>
          <a
            href="https://visionhorizon.enterprises/?utm_source=modernexplorer&utm_medium=footer"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-vhe-credit"
          >
            <img src="/brand/vhe-v-mark.svg" alt="Vision Horizon Enterprises" width="24" height="24" />
            Website by{' '}
            <span className="footer-vhe-name">Vision Horizon Enterprises</span>
          </a>
          <div className="ft-br">
            <p className="ft-coords">
              Crestone · San Luis Valley, Colorado · Near Great Sand Dunes National Park
            </p>
            <a href="https://app.modernexplorer.me/guide/login" target="_blank" rel="noopener noreferrer" className="footer-sigil footer-sigil--pulse footer-sigil--guide" >⬡</a>
            <a href="https://research.modernexplorer.me" target="_blank" rel="noopener noreferrer" className="footer-sigil footer-sigil--float" >⊙</a>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes footer-spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes footer-pulse {
          0%, 100% { opacity: 0.4; transform: scale(0.9); filter: drop-shadow(0 0 2px #cbf36e); }
          50%       { opacity: 0.8; transform: scale(1.1); filter: drop-shadow(0 0 8px #cbf36e) drop-shadow(0 0 16px #cbf36e66); }
        }
        .footer-sigil--spin  { animation: footer-spin  8s linear infinite; }
        .footer-sigil--pulse { animation: footer-pulse 3s ease-in-out infinite; }
        @keyframes footer-float {
          0%, 100% { opacity: 0.5; transform: scale(0.95); filter: drop-shadow(0 0 2px #cbf36e); }
          50%       { opacity: 0.9; transform: scale(1.05); filter: drop-shadow(0 0 10px #cbf36e) drop-shadow(0 0 20px #cbf36e66); }
        }
        .footer-sigil--float { animation: footer-float 6s ease-in-out infinite; }
        /* Desktop values below mirror the old inline styles exactly. */
        .ft-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 48px; margin-bottom: 64px; }
        .ft-logo { height: 48px; width: auto; object-fit: contain; margin-bottom: 20px; }
        .ft-blurb { color: var(--text-muted); font-size: 15px; line-height: 1.7; max-width: 320px; }
        .ft-social { display: flex; gap: 12px; margin-top: 24px; }
        .ft-chip { padding: 8px 14px; border: 1px solid var(--border); border-radius: 3px; font-size: 12px;
          font-family: var(--font-alt); font-weight: 600; letter-spacing: 0.08em; color: var(--text-muted); transition: var(--ease); }
        .ft-h { font-family: var(--font-heading); font-size: 12px; font-weight: 700; letter-spacing: 0.2em;
          text-transform: uppercase; color: var(--accent); margin-bottom: 20px; }
        .ft-link { display: block; color: var(--text-muted); font-size: 14px; margin-bottom: 12px; transition: color 0.15s; }
        .ft-cta-text { color: var(--text-muted); font-size: 14px; line-height: 1.6; margin-bottom: 16px; }
        .ft-cta-btn { font-size: 13px; padding: 10px 20px; }
        .ft-bottom { border-top: 1px solid var(--border); padding-top: 28px; display: flex; justify-content: space-between;
          align-items: center; flex-wrap: wrap; gap: 16px; }
        .ft-bl, .ft-br { display: flex; align-items: center; gap: 16px; }
        .ft-copy, .ft-coords { color: var(--text-dim); font-size: 13px; font-family: var(--font-alt); margin: 0; }
        .ft-vcoord { opacity: 0.5; }
        .footer-sigil { color: #cbf36e; opacity: 0.7; font-size: 42px; text-decoration: none; user-select: none;
          cursor: default; display: inline-block; line-height: 1; padding: 12px; }
        .footer-sigil--pulse { opacity: 0.8; }
        @media (max-width: 900px) {
          .ft-grid { grid-template-columns: 1fr 1fr; }
        }
        /* Phone: lean two-column layout. Primary nav lives in the bottom nav / More sheet, so the
           three links it duplicates are dropped here. Every tap target is >= 44px. */
        @media (max-width: 767px) {
          footer.ft { padding-top: 28px !important; padding-bottom: calc(16px + var(--bn-offset, 0px)) !important; }
          .ft-grid { grid-template-columns: 1fr 1fr; gap: 0 16px; margin-bottom: 8px; }
          .ft-cta { grid-column: 1 / -1; order: 0; display: flex; align-items: center; gap: 12px; padding: 0 0 14px; }
          .ft-brand { grid-column: 1 / -1; order: 1; }
          /* Both link columns dissolve into the one 2-col grid so rows stay even. Their headings
             stay in the DOM for screen readers but are visually hidden. */
          .ft-col { display: contents; }
          .ft-col .ft-link { order: 2; }
          .ft-col .ft-h, .ft-cta .ft-h { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; margin: 0; }
          .ft-cta-extra { display: none; }
          .ft-logo { display: none; }
          .ft-blurb { display: none; }
          .ft-social { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 0; }
          .ft-chip { display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 6px;
            text-align: center; font-size: 12px; }
          .ft-cta-text { flex: 1; font-size: 14px; line-height: 1.4; margin: 0; }
          .ft-cta-btn { min-height: 44px; flex-shrink: 0; white-space: nowrap; }
          .ft-link { display: flex; align-items: center; min-height: 44px; margin-bottom: 0; font-size: 14px; }
          .ft-navdup { display: none; }
          .ft-bottom { flex-direction: column; align-items: stretch; flex-wrap: nowrap; gap: 0; padding-top: 12px; }
          .ft-bl, .ft-br { gap: 4px; }
          .ft-br { justify-content: space-between; }
          .ft-copy { color: var(--text-muted); font-size: 13px; line-height: 1.45; }
          .ft-coords { color: #7383a0; font-size: 12px; line-height: 1.45; flex: 1; }
          .ft-vcoord { opacity: 1; display: block; }
          .footer-sigil { font-size: 24px; padding: 0; min-width: 44px; min-height: 44px; display: inline-flex;
            align-items: center; justify-content: center; flex-shrink: 0; }
          footer .footer-vhe-credit { min-height: 44px; font-size: 0.8rem; color: var(--text-muted); }
        }
        .footer-vhe-credit {
          display: flex;
          align-items: center;
          gap: 7px;
          font-size: 0.78rem;
          font-family: var(--font-alt);
          color: rgba(255, 255, 255, 0.40);
          text-decoration: none;
          transition: color 0.2s ease;
        }
        .footer-vhe-credit img {
          width: 24px;
          height: 24px;
          flex-shrink: 0;
          transition: filter 0.2s ease;
        }
        .footer-vhe-name {
          font-weight: 700;
          letter-spacing: 0.04em;
          background: linear-gradient(135deg, #FF00C8 0%, #8800FF 50%, #00E5FF 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          color: #8800FF;
          opacity: 0.78;
          transition: opacity 0.2s ease;
        }
        .footer-vhe-credit:hover { color: rgba(255, 255, 255, 0.65); }
        .footer-vhe-credit:hover .footer-vhe-name { opacity: 1; }
        .footer-vhe-credit:hover img { filter: drop-shadow(0 0 6px rgba(136, 0, 255, 0.55)); }
      `}</style>
    </footer>
  );
}
