import { useEffect, useRef, useState } from 'react';
import SEO from '../components/SEO';
import { useWaitlist } from '../context/WaitlistContext';
import GhostGlyph from '../components/GhostGlyph';
import photoConfig from '../data/membershipPhotos.json';

interface Photo { src: string; width: number; height: number; alt: string; position?: string }
const PHOTOS = photoConfig as unknown as Record<string, Photo>;

// ─── Feature card data ────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: '◈',
    title: 'The Classroom',
    desc: 'Structured courses in field research, cryptozoology, and local history — plus guided audio field training you can run yourself.',
    slot: 'courses-preview',
  },
  {
    icon: '⬡',
    title: 'Community',
    desc: 'Member directory, direct messages, and live topic channels. Talk to people who take this as seriously as you do.',
    slot: 'community-preview',
  },
  {
    icon: '◉',
    title: 'Expeditions & Field Ops',
    desc: 'Member-only expedition slots and meetups. Get to places that never appear on public tour schedules.',
    slot: 'expeditions-preview',
  },
  {
    icon: '▲',
    title: 'Ranks & Archetypes',
    desc: 'Earn your path — Tracker, Sage, or Guide. Badges, leaderboards, and recognition that actually means something in the field.',
    slot: 'ranks-preview',
  },
  {
    icon: '▣',
    title: 'The Library',
    desc: 'Curated books and audiobooks: field research, regional history, documented anomalies. Updated continuously.',
    slot: 'library-preview',
  },
  {
    icon: '✦',
    title: 'Member Email',
    desc: 'Your own @thefrontier.work address. A field identity that travels with you.',
    slot: 'email-preview',
  },
] as const;

const TIERS = [
  { name: 'Visitor',      tag: 'Free forever — community access, public courses.'     },
  { name: 'Scout',        tag: 'Full Library, classroom, and member channels.'          },
  { name: 'Trailblazer', tag: 'Priority expedition slots, member email, leaderboards.' },
  { name: 'Expedition',  tag: 'All-access — private ops, mentorship, field partner network.' },
] as const;

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function Membership() {
  const { open: openWaitlist } = useWaitlist();
  const rowRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  // Track which card is snapped in view (drives the dots). Only meaningful under 768px,
  // where .mb-cards is a scroll-snap row; on desktop it is a grid and this stays at 0.
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const onScroll = () => {
      const card = row.firstElementChild as HTMLElement | null;
      if (!card || row.scrollWidth <= row.clientWidth + 1) { setActive(0); return; }
      const step = card.offsetWidth + 12; // card width + row gap (see .mb-cards)
      setActive(Math.max(0, Math.min(FEATURES.length - 1, Math.round(row.scrollLeft / step))));
    };
    row.addEventListener('scroll', onScroll, { passive: true });
    return () => row.removeEventListener('scroll', onScroll);
  }, []);

  const goTo = (i: number) => {
    const row = rowRef.current;
    const card = row?.children[i] as HTMLElement | undefined;
    if (!row || !card) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: card.offsetLeft - row.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth' });
  };

  const onRowKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    goTo(Math.max(0, Math.min(FEATURES.length - 1, active + (e.key === 'ArrowRight' ? 1 : -1))));
  };

  return (
    <>
      <style>{`
        .mb-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px; }
        .mb-dots { display: none; }
        .mb-login { position: absolute; top: 90px; right: 24px; display: flex; align-items: center; gap: 10px; }
        @media (max-width: 767px) {
          .mb-hero { min-height: 100svh !important; padding: 96px 20px 40px !important; }
          /* Login note leaves the absolute corner and sits in flow, centred, with real spacing
             under the fixed header. */
          .mb-login { position: static; margin: 0 0 28px; justify-content: center; }
          .mb-hero-cta { margin-top: 8px !important; }
          .mb-cards { display: flex; gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory;
            scroll-padding-left: 16px; padding: 4px 16px 8px; margin: 0 -16px;
            scrollbar-width: none; overscroll-behavior-x: contain; }
          .mb-cards::-webkit-scrollbar { display: none; }
          /* One card nearly full width; the next peeks ~24px from the right edge (its accent border
             + padding only, so the Mesa edge tab never sits over card text). */
          .mb-card { flex: 0 0 calc(100% - 20px); scroll-snap-align: start; scroll-snap-stop: always; }
          .mb-cards:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
          .mb-dots { display: flex; justify-content: center; margin-top: 4px; }
          /* 44px tap target around an 8px visual dot. */
          .mb-dot { position: relative; width: 28px; height: 44px; background: none; border: 0; padding: 0; cursor: pointer; }
          .mb-dot::before { content: ''; position: absolute; left: 50%; top: 50%; width: 8px; height: 8px;
            margin: -4px 0 0 -4px; border-radius: 50%; background: var(--text-dim); transition: background .2s, transform .2s; }
          .mb-dot[aria-current="true"]::before { background: var(--accent); transform: scale(1.35); }
          .mb-dot:focus-visible { outline: 2px solid var(--accent); outline-offset: -4px; border-radius: 8px; }
          #inside.section { padding-top: 40px !important; }
          #inside .container > div:first-child { margin-bottom: 28px !important; }
        }
        @media (max-width: 767px) and (prefers-reduced-motion: reduce) {
          .mb-dot::before { transition: none; }
        }
      `}</style>
      <SEO
        title="The Frontier — Modern Explorer Membership"
        description="Join The Frontier: the Modern Explorer membership community. Courses, field training, expeditions, ranks, and a library built for people who take the hunt seriously. Waitlist open now."
        url="/membership"
        keywords="Modern Explorer membership, The Frontier, field research community, cryptozoology courses, San Luis Valley expeditions, paranormal training"
      />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="mb-hero" style={{
        // 100vh is the fallback; .mb-hero sets 100svh (small viewport, stable while the
        // mobile URL bar collapses).
        minHeight: '100vh', display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: 'center',
        padding: '120px 24px 80px',
        background: 'radial-gradient(ellipse 80% 60% at 50% 30%, rgba(203,243,110,0.04) 0%, transparent 70%)',
        position: 'relative', textAlign: 'center',
      }}>
        {/* Ghost login note — top-right ish, rendered below the nav */}
        <div className="mb-login">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>Already a member?</span>
          <button
            disabled
            title="Member login opens at launch"
            style={{
              fontFamily: 'var(--font-heading)', fontSize: 11, fontWeight: 600,
              letterSpacing: '0.1em', textTransform: 'uppercase',
              color: 'var(--text-dim)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', padding: '6px 14px',
              cursor: 'not-allowed', background: 'transparent',
            }}
          >
            Member Login
          </button>
        </div>

        <p style={{ fontFamily: 'var(--font-heading)', fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--accent)', opacity: 0.8, marginBottom: 18 }}>
          Modern Explorer · Membership Community
        </p>

        <h1 style={{
          fontFamily: 'var(--font-heading)', fontWeight: 700,
          fontSize: 'clamp(3.5rem, 10vw, 7rem)',
          letterSpacing: '0.06em', textTransform: 'uppercase',
          color: 'var(--text)', lineHeight: 0.95,
          marginBottom: 28,
        }}>
          The Frontier
        </h1>

        <p style={{ fontSize: 'clamp(1rem, 2.2vw, 1.25rem)', color: 'var(--text-muted)', maxWidth: 540, lineHeight: 1.65, marginBottom: 18 }}>
          A community of modern explorers — training, expeditions, and the hunt for what's out there.
        </p>

        <div className="mb-hero-cta" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', marginTop: 16 }}>
          <button
            onClick={() => openWaitlist('Membership — Hero section')}
            className="btn btn-primary"
            style={{ padding: '13px 32px', fontSize: 14 }}
          >
            Join the Waiting List
          </button>
          <a
            href="#inside"
            style={{
              padding: '13px 32px', fontSize: 14, fontFamily: 'var(--font-heading)',
              fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
              color: 'var(--text-muted)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', display: 'inline-flex', alignItems: 'center', gap: 8,
            }}
          >
            What's Inside
          </a>
        </div>

        {/* Divider */}
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg, transparent, var(--border-accent), transparent)' }} />
      </section>

      {/* ── Feature cards ────────────────────────────────────────────────── */}
      <section id="inside" className="section" style={{ background: 'var(--bg-section)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--accent)', opacity: 0.8, marginBottom: 12 }}>
              What you get
            </p>
            <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', color: 'var(--text)' }}>Built for the Field</h2>
          </div>

          <div
            ref={rowRef}
            className="mb-cards"
            role="region"
            aria-roledescription="carousel"
            aria-label="Membership features"
            tabIndex={0}
            onKeyDown={onRowKey}
          >
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                className="mb-card"
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${FEATURES.length}: ${f.title}`}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderLeft: '3px solid var(--accent)',
                  borderRadius: 'var(--radius)',
                  padding: '28px 24px 24px',
                  display: 'flex', flexDirection: 'column', gap: 12,
                }}
              >
                <span style={{ fontFamily: 'var(--font-heading)', fontSize: 22, color: 'var(--accent)', opacity: 0.85 }}>{f.icon}</span>
                <h3 style={{ fontSize: '1.05rem', color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{f.title}</h3>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.65, flexGrow: 1 }}>{f.desc}</p>
                {/* Mood photo (not a product screenshot). Fixed aspect-ratio box → no layout shift. */}
                {PHOTOS[f.slot] && (
                  <div style={{ aspectRatio: '16 / 9', borderRadius: 3, overflow: 'hidden', marginTop: 6, background: '#070b14' }}>
                    <img
                      src={PHOTOS[f.slot].src}
                      alt={PHOTOS[f.slot].alt}
                      width={PHOTOS[f.slot].width}
                      height={PHOTOS[f.slot].height}
                      loading="lazy"
                      decoding="async"
                      style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: PHOTOS[f.slot].position }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
          {/* Position dots — phone only (CSS). Buttons so keyboard/AT users can jump to a card. */}
          <div className="mb-dots" role="group" aria-label="Choose feature card">
            {FEATURES.map((f, i) => (
              <button
                key={f.title}
                type="button"
                className="mb-dot"
                aria-label={`Show ${f.title} (${i + 1} of ${FEATURES.length})`}
                aria-current={i === active ? 'true' : undefined}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ── Tier strip ───────────────────────────────────────────────────── */}
      <section style={{ padding: '80px 0', background: 'var(--bg)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', position: 'relative', overflow: 'hidden' }}>
        <GhostGlyph variant="mandala" style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'min(70vw, 640px)' }} />
        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <p style={{ fontFamily: 'var(--font-heading)', fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--accent)', opacity: 0.8, marginBottom: 12 }}>
              Membership tiers
            </p>
            <h2 style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.4rem)', color: 'var(--text)' }}>Choose Your Path</h2>
            <p style={{ color: 'var(--text-muted)', marginTop: 10, fontSize: 14 }}>Pricing revealed at launch. Join the waitlist to lock founding-member rates.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
            {TIERS.map((t, i) => (
              <div
                key={t.name}
                style={{
                  background: 'var(--bg-card)',
                  border: `1px solid ${i === 2 ? 'var(--border-accent)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius)',
                  padding: '28px 20px',
                  position: 'relative',
                }}
              >
                {i === 2 && (
                  <span style={{
                    position: 'absolute', top: -1, right: 16,
                    background: 'var(--accent)', color: '#0b0f1c',
                    fontFamily: 'var(--font-heading)', fontSize: 9, fontWeight: 700,
                    letterSpacing: '0.15em', textTransform: 'uppercase',
                    padding: '3px 8px', borderRadius: '0 0 3px 3px',
                  }}>Popular</span>
                )}
                <p style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: i === 2 ? 'var(--accent)' : 'var(--text)', marginBottom: 10 }}>
                  {t.name}
                </p>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.55 }}>{t.tag}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Waitlist CTA ──────────────────────────────────────────────────── */}
      <section id="waitlist" className="section" style={{ background: 'var(--bg-section)' }}>
        <div style={{ maxWidth: 560, margin: '0 auto', padding: '0 24px', textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-heading)', fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--accent)', opacity: 0.8, marginBottom: 14 }}>
            Founding access
          </p>
          <h2 style={{ fontSize: 'clamp(1.6rem, 4vw, 2.6rem)', color: 'var(--text)', marginBottom: 14 }}>
            Join the Waiting List
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 15, lineHeight: 1.7, marginBottom: 40 }}>
            We'll email you the moment doors open — and founding members get first access, locked-in rates, and a founding badge that never resets.
          </p>
          <button
            onClick={() => openWaitlist('Membership — Waitlist CTA')}
            className="btn btn-primary"
            style={{ padding: '14px 40px', fontSize: 15 }}
          >
            Join the Waiting List
          </button>
        </div>
      </section>
    </>
  );
}
