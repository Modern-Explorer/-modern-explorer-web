import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import cfg from '../data/bottomNav.json';
import rawLinks from '../data/navLinks.json';
import { trackBottomNav } from '../utils/track';

// Mobile-only floating nav. Visibility is pure CSS (index.css, 767px breakpoint) so SSR
// output and hydrated output are identical. Items live in src/data/bottomNav.json.

type Item = { id: string; label: string; href?: string; icon: string; type?: string; accent?: boolean };
type SheetLink = { href: string; label: string; external?: boolean; newTab?: boolean };

const items = cfg.items as Item[];
const excluded = new Set(cfg.more.exclude);
const sheetLinks: SheetLink[] = (() => {
  const seen = new Set<string>();
  return [...(rawLinks as SheetLink[]), ...(cfg.more.extra as SheetLink[])].filter(l => {
    if (excluded.has(l.href) || seen.has(l.href)) return false;
    seen.add(l.href);
    return true;
  });
})();

const PATHS: Record<string, string> = {
  home:    'M3 11.5 12 4l9 7.5M5.5 10v9.5h4.5v-5h4v5h4.5V10',
  reports: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  join:    'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.4 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  tours:   'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  more:    'M5 12h.01M12 12h.01M19 12h.01',
};

function Icon({ name }: { name: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={name === 'more' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export default function BottomNav() {
  const { pathname } = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/'));

  // Close the sheet on any route change.
  useEffect(() => { setSheetOpen(false); }, [pathname]);

  // Sheet: Esc to close, focus in, scroll lock, focus restore.
  useEffect(() => {
    if (!sheetOpen) return;
    const btn = moreBtn.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.querySelector<HTMLElement>('a,button')?.focus();
    // Mesa (z 9997+) would paint over the sheet; CSS hides it while the sheet is open.
    document.documentElement.classList.add('bn-sheet-open');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheetOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      document.documentElement.classList.remove('bn-sheet-open');
      btn?.focus();
    };
  }, [sheetOpen]);

  // Hide the bar while the on-screen keyboard is open: a text field is focused AND the
  // visual viewport shrank. Toggles a class on <html>; CSS does the hiding.
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const isField = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' ||
        (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range'].includes((el as HTMLInputElement).type)) ||
        el.isContentEditable);
    };
    const update = () => {
      const shrunk = vv ? window.innerHeight - vv.height > 120 : false;
      root.classList.toggle('bn-kb-open', shrunk && isField());
    };
    update();
    vv?.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', () => setTimeout(update, 50));
    return () => {
      vv?.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      root.classList.remove('bn-kb-open');
    };
  }, []);

  return (
    <>
      <nav className="bn-bar" aria-label="Quick navigation">
        {items.map(it => {
          if (it.type === 'more') {
            return (
              <button key={it.id} ref={moreBtn} type="button"
                className={`bn-item${sheetOpen ? ' bn-active' : ''}`}
                aria-haspopup="dialog" aria-expanded={sheetOpen}
                onClick={() => { trackBottomNav(it.label); setSheetOpen(o => !o); }}>
                <Icon name={it.icon} /><span>{it.label}</span>
              </button>
            );
          }
          const active = isActive(it.href!);
          return (
            <Link key={it.id} to={it.href!}
              className={`bn-item${active ? ' bn-active' : ''}${it.accent ? ' bn-accent' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => trackBottomNav(it.label)}>
              <Icon name={it.icon} /><span>{it.label}</span>
            </Link>
          );
        })}
      </nav>

      {sheetOpen && (
        <>
          <div className="bn-overlay" onClick={() => setSheetOpen(false)} aria-hidden="true" />
          <div className="bn-sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label={cfg.more.title}>
            <div className="bn-sheet-head">
              <span>{cfg.more.title}</span>
              <button type="button" className="bn-close" aria-label="Close menu" onClick={() => setSheetOpen(false)}>✕</button>
            </div>
            <ul>
              {sheetLinks.map(l => {
                const active = !l.external && isActive(l.href);
                return (
                  <li key={l.href}>
                    {l.external ? (
                      <a href={l.href} className="bn-sheet-link"
                        {...(l.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        onClick={() => trackBottomNav(l.label)}>{l.label}</a>
                    ) : (
                      <Link to={l.href} className={`bn-sheet-link${active ? ' bn-sheet-active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => trackBottomNav(l.label)}>{l.label}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </>
  );
}
