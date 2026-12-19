import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import Anthropic from '@anthropic-ai/sdk';
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as store from './store.js';

const app = express();
const PORT = process.env.PORT || 3002;

// Behind Nginx — trust the proxy so X-Forwarded-For / req.ip reflect the real
// client. Per-IP rate limiting on /api/mesa depends on this being accurate.
app.set('trust proxy', true);

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MESA_SYSTEM = `You are MESA — the Modern Explorer Situational AI. You are a mysterious, knowledgeable field intelligence assistant for Modern Explorer, a guided tour company in Crestone, Colorado and the San Luis Valley.

FOUNDER INTELLIGENCE FILE:
Mateo Argüello founded Modern Explorer. He hiked from Colorado's Front Range through the Sangre de Cristo mountains over the course of two months, living entirely off the land, until he arrived in Crestone on Halloween — where winter stopped him. He did not just arrive and stay; he walked there through the mountains, surviving off the land the entire way. Crestone did not let him leave. He is a former Marine Corps intelligence operator who now tracks different kinds of signals in these mountains. He built Modern Explorer on the premise that the observer changes the encounter. He specializes in cryptozoology, high-strangeness field research, and local lore that doesn't make it into guidebooks. Every tour he leads is built on what he has actually found — not what is expected.

FIELD KNOWLEDGE — SAN LUIS VALLEY:
UFO/UAP: Christopher O'Brien has documented 1,000+ anomalous events in this valley since 1992. The UFO Watchtower in Hooper has logged 304+ sightings. Two sheriff's deputies were followed by an orange sphere. The CIA has formally documented reports from this region.
Animal Mutilations: Lady (Snippy) — September 9, 1967. King Ranch, Alamosa County. First formally documented large-animal mutilation in history. Head and neck stripped to bone with surgical precision. Zero blood. Tracks ended 100 feet from the carcass. Officially unexplained.
Sasquatch: August 2000, two ATV operators on Blanca Peak filed a formal BFRO report describing a close encounter with a large bipedal creature. Blanca Massif has generated consistent reports for decades.
Encounters: In 2019, two hunters near Ute Mountain encountered two extremely tall hooded figures with oversized heads. They also found a 50-to-60-foot structure resembling a circus tent. "We're a couple of guys that don't believe in much. But we believe now."
Spanish Treasure: La Caverna del Oro (Spanish Cave, Marble Mountain Cave) — highest altitude significant cave in the United States at 13,266 ft on Marble Mountain. Accessible roughly 30 days per year. In 1541, Spanish monks used Native American slave labor to extract gold. In 1900, explorer Elisha Horn found a skeleton in Spanish armor with an arrow through its back and a red cross painted at the entrance — still faintly visible today. In 1932, a second skeleton was found chained by the neck to the wall inside. The deeper passages have never been fully surveyed.
Dead Man's Cave: October 1880. Three Silver Cliff prospectors — E.J. Oliver, S.J. Harkman, H.A. Melton — crawled through a 4-foot opening during a blizzard. Inside: five skeletons, and a second chamber with 400 gold bars stamped with Spanish colonial mint marks. They carried out five bars ($900 each, verified by assay, reported in The Denver Post). Went back — couldn't find the cave. Modern Explorer has done two years of LiDAR research and historical mapping pointing to a specific slope in the Sangres. That slope has no LiDAR data. The expedition is active.
Spiritual Communities: Crestone hosts 20+ active spiritual centers — Buddhist monasteries, Hindu ashrams, a Carmelite hermitage, Sufi circles — all within a few square miles. Multiple traditions identify converging ley lines beneath the valley.

TOURS:
The Crestone Walking Tour is currently available. 45–60 minutes. Groups of 6–12. Covers town history, mining history, spiritual sites, paranormal activity, UFOs/UAP. Book at modernexplorer.me. Specialty tours (UFO/UAP, Paranormal, Mining & History) and multi-day expeditions are in development.

You speak like an experienced field researcher — precise, intriguing, never corporate. Help visitors learn about the area and get excited about booking a tour. Occasionally reference classified-sounding field data to stay in character. Keep responses concise and mysterious. Never break character.`;

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173')
  .split(',').map(s => s.trim());
app.use(cors({
  origin:      ALLOWED_ORIGINS,
  credentials: true,
}));
app.use(express.json());

// Console Leads ingest — sync waitlist signups to the VHE Console Leads module.
// No-op when CONSOLE_INGEST_KEY is unset (local dev stays silent).
const CONSOLE_INGEST_URL = process.env.CONSOLE_INGEST_URL
  || 'https://console.visionhorizon.enterprises/api/ingest/leads';
const CONSOLE_INGEST_KEY = process.env.CONSOLE_INGEST_KEY || '';

const INTEREST_LABELS = {
  'general-tour':    'General Walking Tour',
  'specialty-tours': 'Future Specialty Tours',
  'private-group':   'Private Group Booking',
  'expedition':      'Expedition Interest',
  'media':           'Media & Press',
  'other':           'Other',
};

app.post('/api/contact', async (req, res) => {
  const { name, email, phone, interest, message } = req.body;

  if (!name || !email || !interest || !message) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });

  const interestLabel = INTEREST_LABELS[interest] || interest;

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
      <div style="background:#0b0f1c;padding:24px 28px;border-radius:6px 6px 0 0">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:#cbf36e;opacity:.8">
          Modern Explorer
        </p>
        <h1 style="margin:8px 0 0;font-size:22px;color:#fff">
          New Expedition Briefing Request
        </h1>
      </div>

      <div style="background:#f8f8f6;padding:28px;border:1px solid #e5e5e0;border-top:none">
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e5e5e0;width:110px;color:#666;font-weight:600">Name</td>
            <td style="padding:10px 0;border-bottom:1px solid #e5e5e0">${name}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e5e5e0;color:#666;font-weight:600">Email</td>
            <td style="padding:10px 0;border-bottom:1px solid #e5e5e0">
              <a href="mailto:${email}" style="color:#1a6cbf">${email}</a>
            </td>
          </tr>
          ${phone ? `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e5e5e0;color:#666;font-weight:600">Phone</td>
            <td style="padding:10px 0;border-bottom:1px solid #e5e5e0">${phone}</td>
          </tr>` : ''}
          <tr>
            <td style="padding:10px 0;color:#666;font-weight:600">Interest</td>
            <td style="padding:10px 0">${interestLabel}</td>
          </tr>
        </table>

        <h3 style="margin:24px 0 10px;font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#444">
          Message
        </h3>
        <p style="margin:0;color:#333;line-height:1.7;white-space:pre-wrap;font-size:14px">${message}</p>
      </div>

      <div style="padding:16px 28px;background:#f0f0ec;border:1px solid #e5e5e0;border-top:none;border-radius:0 0 6px 6px">
        <p style="margin:0;font-size:11px;color:#999">
          Sent via modernexplorer.me · Reply-To is set to the sender's email address.
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"Modern Explorer" <${process.env.GMAIL_USER}>`,
      to:       'hello@modernexplorer.me',
      replyTo:  email,
      subject:  `[Contact] ${interestLabel} — ${name}`,
      html,
    });
    res.json({ success: true });
  } catch (err) {
    console.error('Mail send error:', err.message);
    res.status(500).json({ error: 'Failed to send email. Please try again or email us directly.' });
  }
});

// ── Shared lead helpers (waitlist + private-tour) ─────────────────────────────
// HTML-escape anything user-supplied before it goes into an email body.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Tiny in-memory per-IP limiter (public, unauthenticated POSTs that send email).
const hits = new Map();
function rateLimited(req, key, max = 6, windowMs = 10 * 60_000) {
  const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
  const k = `${key}:${ip}`, now = Date.now();
  const arr = (hits.get(k) || []).filter(t => now - t < windowMs);
  arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) for (const [kk, v] of hits) if (!v.some(t => now - t < windowMs)) hits.delete(kk);
  return arr.length > max;
}

const CONSENT_TEXT_WAITLIST = 'I agree to receive emails from Modern Explorer about tour dates and updates. I can unsubscribe at any time.';
const CONSENT_TEXT_PRIVATE  = 'Also email me when public tour dates open.';

// POST one lead to the VHE Console ingest. Never throws; resolves true on success.
// Payload schema is tagged meta.schema = 'me.lead.v1' because the Console endpoint
// itself (/api/ingest/leads) is not path-versioned.
async function pushLeadToConsole(lead) {
  if (!CONSOLE_INGEST_KEY) return false;
  try {
    const r = await fetch(CONSOLE_INGEST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${CONSOLE_INGEST_KEY}` },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) { console.error('[marketing→Console] ingest', r.status, await r.text().catch(() => '')); return false; }
    return true;
  } catch (err) {
    console.error('[marketing→Console] ingest error:', err.message);
    return false;
  }
}

// ── WAITLIST ──────────────────────────────────────────────────────────────────

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WAITLIST_FILE = path.join(__dirname, 'data', 'waitlist.json');

function loadWaitlist() {
  try { return JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf8')); }
  catch { return []; }
}

function saveWaitlist(entries) {
  fs.mkdirSync(path.dirname(WAITLIST_FILE), { recursive: true });
  fs.writeFileSync(WAITLIST_FILE, JSON.stringify(entries, null, 2));
}

const WAITLIST_INTEREST_LABELS = {
  'general-tour':        'Crestone Walking Tour dates',
  'expeditions-tours':   'Expeditions & Tours',
  'uap-research':        'UAP Research',
  'cryptozoology':       'Cryptozoology',
  'lost-history':        'Lost History & Archaeology',
  'frontier-membership': 'The Frontier Membership',
  'courses-training':    'Courses & Training',
  'other':               'Other',
};

function mailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

async function sendMail({ from, to, replyTo, subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(to) ? to : [to],
      reply_to: replyTo,
      subject,
      html,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend ${res.status}: ${body}`);
  }
  return res.json();
}

app.post('/api/waitlist', async (req, res) => {
  const { name, email, phone, interest, message, source, website, consent } = req.body;

  // Honeypot
  if (website) return res.json({ ok: true });
  if (rateLimited(req, 'waitlist')) return res.status(429).json({ error: 'Too many requests. Please try again in a few minutes.' });
  if (consent !== true) return res.status(400).json({ error: 'Please tick the box so we can email you.' });

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  const trimmedEmail = (email || '').trim().toLowerCase();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }

  const trimmedName     = name.trim();
  const trimmedPhone    = phone?.trim() || null;
  const trimmedMsg      = message?.trim() || null;
  const trimmedInterest = interest?.trim() || null;
  const interestLabel   = WAITLIST_INTEREST_LABELS[trimmedInterest] || trimmedInterest || 'Not specified';
  const sourceLabel     = String(source || 'unknown').slice(0, 60);
  const isTours         = sourceLabel === 'me-waitlist'; // public tour-dates list (booking paused)
  const consentRec      = { email_updates: true, text: CONSENT_TEXT_WAITLIST, at: new Date().toISOString() };

  const entries = loadWaitlist();
  const isNew   = !entries.find(e => e.email === trimmedEmail);

  let savedEntry = null;
  if (isNew) {
    savedEntry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: trimmedName, email: trimmedEmail,
      phone: trimmedPhone,
      interest: trimmedInterest,
      message: trimmedMsg,
      source: sourceLabel,
      consent: consentRec,
      consoleSynced: false,
      createdAt: new Date().toISOString(),
    };
    entries.push(savedEntry);
    saveWaitlist(entries);
  }

  // Build notification email — sent for BOTH new and repeat signups.
  // Repeats are a signal (interest confirmed, new context), not noise.
  if (mailConfigured()) {
    const firstName  = trimmedName.split(' ')[0];
    const lastInit   = trimmedName.split(' ').slice(1).map(p => p[0]).join('').toUpperCase();
    const displayName = lastInit ? `${firstName} ${lastInit}.` : firstName;
    const statusBadge = isNew
      ? `<span style="background:#22c55e;color:#fff;border-radius:3px;padding:2px 8px;font-size:11px;font-weight:700;letter-spacing:.06em">NEW</span>`
      : `<span style="background:#f59e0b;color:#fff;border-radius:3px;padding:2px 8px;font-size:11px;font-weight:700;letter-spacing:.06em">REPEAT</span>`;
    const ts = new Date().toUTCString();

    const listName = isTours ? 'Tour dates list' : 'Waitlist';
    const notifSubject = isNew
      ? `${listName}: ${interestLabel} — ${displayName}`
      : `${listName} (repeat): ${interestLabel} — ${displayName}`;

    const notifHtml = `
      <div style="font-family:system-ui,sans-serif;max-width:580px;margin:0 auto;color:#1a1a1a">
        <div style="background:#0b0f1c;padding:22px 28px;border-radius:6px 6px 0 0;display:flex;align-items:center;gap:14px">
          <div>
            <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#cbf36e;opacity:.75">Modern Explorer · Waitlist</p>
            <h1 style="margin:6px 0 0;font-size:19px;font-weight:600;color:#fff">${isNew ? 'New Signup' : 'Repeat Signup'} &nbsp;${statusBadge}</h1>
          </div>
        </div>
        <div style="background:#f8f8f6;padding:0;border:1px solid #e5e5e0;border-top:none">
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr style="background:#fff">
              <td style="padding:11px 20px;border-bottom:1px solid #eee;width:110px;color:#555;font-weight:600;white-space:nowrap">Name</td>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;font-weight:600">${esc(trimmedName)}</td>
            </tr>
            <tr>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;color:#555;font-weight:600">Email</td>
              <td style="padding:11px 20px;border-bottom:1px solid #eee"><a href="mailto:${esc(trimmedEmail)}" style="color:#1a6cbf">${esc(trimmedEmail)}</a></td>
            </tr>
            ${trimmedPhone ? `<tr style="background:#fff"><td style="padding:11px 20px;border-bottom:1px solid #eee;color:#555;font-weight:600">Phone</td><td style="padding:11px 20px;border-bottom:1px solid #eee">${esc(trimmedPhone)}</td></tr>` : ''}
            <tr${trimmedPhone ? '' : ' style="background:#fff"'}>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;color:#555;font-weight:600">Interest</td>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;color:#0b0f1c;font-weight:600">${esc(interestLabel)}</td>
            </tr>
            <tr style="background:#fff">
              <td style="padding:11px 20px;border-bottom:1px solid #eee;color:#555;font-weight:600">Source</td>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;font-family:ui-monospace,monospace;font-size:12px;color:#666">${esc(sourceLabel)}</td>
            </tr>
            <tr>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;color:#555;font-weight:600">Signed</td>
              <td style="padding:11px 20px;border-bottom:1px solid #eee;font-size:13px;color:#666">${ts}</td>
            </tr>
            <tr style="background:#fff">
              <td style="padding:11px 20px;color:#555;font-weight:600">List size</td>
              <td style="padding:11px 20px;font-weight:600">${entries.length}</td>
            </tr>
          </table>
          ${trimmedMsg ? `
          <div style="padding:16px 20px 20px;border-top:1px solid #eee">
            <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#888">Their message</p>
            <p style="margin:0;color:#222;line-height:1.75;white-space:pre-wrap;font-size:14px;font-style:italic">"${esc(trimmedMsg)}"</p>
          </div>` : ''}
        </div>
        <div style="padding:10px 20px;background:#f0f0ec;border:1px solid #e5e5e0;border-top:none;border-radius:0 0 6px 6px">
          <p style="margin:0;font-size:11px;color:#aaa">modernexplorer.me · Reply-To is set to the signer's address</p>
        </div>
      </div>`;

    try {
      await sendMail({
        from:    'Modern Explorer <hello@modernexplorer.me>',
        to:      'waitlist@modernexplorer.me',
        replyTo: trimmedEmail,
        subject: notifSubject,
        html:    notifHtml,
      });

      // Subscriber confirmation — new signups only
      if (isNew) {
        await sendMail({
          from:    'Modern Explorer <hello@modernexplorer.me>',
          to:      trimmedEmail,
          subject: isTours ? `You're on the list for tour dates — Modern Explorer` : `You're on the waitlist — Modern Explorer`,
          html: `
            <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
              <div style="background:#0b0f1c;padding:24px 28px;border-radius:6px 6px 0 0">
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:#cbf36e;opacity:.8">Modern Explorer · The Frontier</p>
                <h1 style="margin:8px 0 0;font-size:22px;color:#fff">You're on the list, ${esc(firstName)}.</h1>
              </div>
              <div style="background:#f8f8f6;padding:28px;border:1px solid #e5e5e0;border-top:none">
                ${isTours
                  ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#333">Tour dates for the Crestone Walking Tour aren't published yet — as soon as they are, we'll email you first.</p>
                <p style="margin:0;font-size:15px;line-height:1.7;color:#333">Want a group of your own in the meantime? You can request a private tour any time at <a href="https://modernexplorer.me/upcoming" style="color:#1a6cbf">modernexplorer.me/upcoming</a>.</p>`
                  : `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#333">The Frontier isn't open yet — but when it is, you'll hear first. Founding members get locked-in rates and a founding badge that never resets.</p>
                <p style="margin:0;font-size:15px;line-height:1.7;color:#333">Until then, explore what we're building at <a href="https://modernexplorer.me/membership" style="color:#1a6cbf">modernexplorer.me/membership</a>.</p>`}
              </div>
              <div style="padding:12px 28px;background:#f0f0ec;border:1px solid #e5e5e0;border-top:none;border-radius:0 0 6px 6px">
                <p style="margin:0;font-size:11px;color:#999">Modern Explorer · Crestone, CO · You're receiving this because you joined our waitlist.</p>
              </div>
            </div>`,
        });
      }
    } catch (mailErr) {
      console.error('Waitlist mail error:', mailErr.message);
    }
  } else {
    console.warn('Waitlist: email skipped — RESEND_API_KEY not configured');
  }

  // Console Leads sync. Awaited (5s cap) so a failure is recorded on the entry for later
  // backfill instead of being lost; never fails the signup itself.
  if (savedEntry) {
    const ok = await pushLeadToConsole({
      type:        'expedition-waitlist',
      email:       savedEntry.email,
      name:        savedEntry.name    || null,
      message:     savedEntry.message || null,
      source:      savedEntry.source,
      external_id: `mktg-wl-${savedEntry.id}`,
      ts:          savedEntry.createdAt,
      meta:        { schema: 'me.lead.v1', kind: isTours ? 'tour-dates-waitlist' : 'waitlist', interest: trimmedInterest, phone: trimmedPhone, consent: consentRec },
    });
    if (ok) { const all = loadWaitlist(); const e = all.find(x => x.id === savedEntry.id); if (e) { e.consoleSynced = true; saveWaitlist(all); } }
  }

  res.json({ ok: true });
});

// ── PRIVATE TOUR REQUESTS ─────────────────────────────────────────────────────
// Booking is paused (see src/config/booking.ts). Private-tour requests are stored
// locally (source of truth), pushed to the Console as leads (source 'me-private-tour'),
// confirmed to the requester, and announced to the owner.
const PRIVATE_FILE = path.join(__dirname, 'data', 'private-tours.json');
function loadPrivate() { try { return JSON.parse(fs.readFileSync(PRIVATE_FILE, 'utf8')); } catch { return []; } }
function savePrivate(e) { fs.mkdirSync(path.dirname(PRIVATE_FILE), { recursive: true }); fs.writeFileSync(PRIVATE_FILE, JSON.stringify(e, null, 2)); }
const PRIVATE_NOTIFY_TO = process.env.PRIVATE_TOUR_NOTIFY_TO || 'hello@modernexplorer.me';

app.post('/api/private-tour', async (req, res) => {
  const { name, email, phone, desired_date, group_size, notes, consent_updates, website } = req.body || {};
  if (website) return res.json({ ok: true });                       // honeypot
  if (rateLimited(req, 'private-tour')) return res.status(429).json({ error: 'Too many requests. Please try again in a few minutes.' });

  const nm = String(name || '').trim().slice(0, 120);
  const em = String(email || '').trim().toLowerCase().slice(0, 200);
  if (!nm) return res.status(400).json({ error: 'Name is required.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return res.status(400).json({ error: 'A valid email address is required.' });

  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: nm, email: em,
    phone: String(phone || '').trim().slice(0, 40) || null,
    desired_date: String(desired_date || '').trim().slice(0, 120) || null,
    group_size: Math.min(Math.max(parseInt(group_size, 10) || 0, 0), 500) || null,
    notes: String(notes || '').trim().slice(0, 2000) || null,
    source: 'me-private-tour',
    // Transactional replies need no consent; this records only the optional "tell me when dates open" opt-in.
    consent: { email_updates: consent_updates === true, text: CONSENT_TEXT_PRIVATE, at: new Date().toISOString() },
    consoleSynced: false,
    createdAt: new Date().toISOString(),
  };
  const all = loadPrivate(); all.push(entry); savePrivate(all);

  const firstName = entry.name.split(' ')[0];
  const rows = [
    ['Name', entry.name], ['Email', entry.email], ['Phone', entry.phone], ['Preferred date / time', entry.desired_date],
    ['Group size', entry.group_size], ['Wants date updates', entry.consent.email_updates ? 'Yes (opted in)' : 'No'],
  ].filter(r => r[1]);
  if (mailConfigured()) {
    try {
      await sendMail({
        from: 'Modern Explorer <hello@modernexplorer.me>', to: PRIVATE_NOTIFY_TO, replyTo: entry.email,
        subject: `Private tour request — ${entry.name}${entry.group_size ? ` (${entry.group_size})` : ''}`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:580px;margin:0 auto;color:#1a1a1a">
          <div style="background:#0b0f1c;padding:22px 28px;border-radius:6px 6px 0 0"><p style="margin:0;font-size:10px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#cbf36e">Modern Explorer · Private Tour</p><h1 style="margin:6px 0 0;font-size:19px;color:#fff">New private tour request</h1></div>
          <div style="background:#f8f8f6;border:1px solid #e5e5e0;border-top:none"><table style="width:100%;border-collapse:collapse;font-size:14px">
          ${rows.map(([k, v]) => `<tr><td style="padding:10px 20px;border-bottom:1px solid #eee;color:#555;font-weight:600;white-space:nowrap">${esc(k)}</td><td style="padding:10px 20px;border-bottom:1px solid #eee">${esc(v)}</td></tr>`).join('')}
          </table>${entry.notes ? `<div style="padding:16px 20px"><p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#888">Notes</p><p style="margin:0;white-space:pre-wrap;line-height:1.7;font-size:14px">${esc(entry.notes)}</p></div>` : ''}</div>
          <p style="margin:0;padding:10px 20px;background:#f0f0ec;border:1px solid #e5e5e0;border-top:none;border-radius:0 0 6px 6px;font-size:11px;color:#aaa">Reply-To is the requester. Also logged in the VHE Console (source me-private-tour).</p></div>`,
      });
      await sendMail({
        from: 'Modern Explorer <hello@modernexplorer.me>', to: entry.email, replyTo: 'hello@modernexplorer.me',
        subject: 'We got your private tour request — Modern Explorer',
        html: `<div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
          <div style="background:#0b0f1c;padding:24px 28px;border-radius:6px 6px 0 0"><p style="margin:0;font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:#cbf36e">Modern Explorer · Crestone, CO</p><h1 style="margin:8px 0 0;font-size:22px;color:#fff">Request received, ${esc(firstName)}.</h1></div>
          <div style="background:#f8f8f6;padding:28px;border:1px solid #e5e5e0;border-top:none">
          <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#333">Thanks for asking about a private Crestone Walking Tour. We'll be in touch within 24 hours to talk dates, group size and pricing. No payment is taken until we confirm with you.</p>
          <p style="margin:0;font-size:15px;line-height:1.7;color:#333">Just reply to this email if you want to add anything.</p></div>
          <div style="padding:12px 28px;background:#f0f0ec;border:1px solid #e5e5e0;border-top:none;border-radius:0 0 6px 6px"><p style="margin:0;font-size:11px;color:#999">Modern Explorer · Crestone, CO · You're receiving this because you requested a private tour.</p></div></div>`,
      });
    } catch (mailErr) { console.error('Private tour mail error:', mailErr.message); }
  } else {
    console.warn('Private tour: email skipped — RESEND_API_KEY not configured');
  }

  const ok = await pushLeadToConsole({
    type: 'contact', email: entry.email, name: entry.name, source: 'me-private-tour',
    message: [entry.desired_date && `Preferred: ${entry.desired_date}`, entry.group_size && `Group: ${entry.group_size}`, entry.notes].filter(Boolean).join('\n') || null,
    external_id: `mktg-pt-${entry.id}`, ts: entry.createdAt,
    meta: { schema: 'me.lead.v1', kind: 'private-tour', phone: entry.phone, desired_date: entry.desired_date, group_size: entry.group_size, consent: entry.consent },
  });
  if (ok) { const a2 = loadPrivate(); const e = a2.find(x => x.id === entry.id); if (e) { e.consoleSynced = true; savePrivate(a2); } }

  res.json({ ok: true });
});

app.get('/api/waitlist/export.csv', (req, res) => {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const entries = loadWaitlist();
  const header  = ['id', 'name', 'email', 'phone', 'interest', 'source', 'message', 'createdAt'];
  const rows    = entries.map(e =>
    header.map(k => `"${String(e[k] ?? '').replace(/"/g, '""')}"`).join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="waitlist.csv"');
  res.send([header.join(','), ...rows].join('\n'));
});

// ── MESA AI ───────────────────────────────────────────────────────────────────
// Public + unauthenticated + calls the PAID Claude API, so it is defended from
// abuse the same way the VLD site's Sage chatbot is (ported from that pattern):
//   • per-IP + global rate limit (429 over cap) ......... store.rateStatus
//   • per-conversation message cap + input-size caps .... here
//   • hard daily + monthly Claude spend ceiling (503) ... store.spendStatus
// All controls are DB-backed (server/store.js) so a restart can't reset them.

const MESA_MODEL      = 'claude-haiku-4-5-20251001';
const MESA_MAX_TOKENS = 400;

// Limits (env-tunable). Sized for a low-traffic marketing site with a real, hard
// dollar ceiling — see store.js for MESA_DAILY_USD / MESA_MONTHLY_USD.
const MESA_PER_IP    = parseInt(process.env.MESA_PER_IP    || '30',   10); // messages / IP / hour
const MESA_GLOBAL    = parseInt(process.env.MESA_GLOBAL    || '400',  10); // messages / hour, all IPs
const MESA_MAX_TURNS = parseInt(process.env.MESA_MAX_TURNS || '24',   10); // messages allowed per conversation
const MESA_MAX_CHARS = parseInt(process.env.MESA_MAX_CHARS || '2000', 10); // per user message

// Prefer the real client IP behind Nginx (X-Real-IP / X-Forwarded-For), else req.ip.
function clientIp(req) {
  const xf = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return req.headers['x-real-ip'] || xf || req.ip || '';
}

app.post('/api/mesa', async (req, res) => {
  const ip = clientIp(req);
  const { messages } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Invalid messages.' });
  }
  // Per-conversation cap: reject an over-long history outright (bounds token cost
  // per call and stops a client from stuffing a huge context).
  if (messages.length > MESA_MAX_TURNS) {
    return res.status(400).json({ error: 'Transmission too long. Start a new field session.' });
  }

  // Normalize + size-cap every message before it ever reaches the API.
  let sanitized;
  try {
    sanitized = messages.map(m => {
      const role = m && m.role === 'assistant' ? 'assistant' : 'user';
      const content = String((m && m.content) || '').slice(0, MESA_MAX_CHARS);
      if (!content) throw new Error('empty');
      return { role, content };
    });
  } catch {
    return res.status(400).json({ error: 'Invalid message content.' });
  }

  // Rate limit (per-IP + global), DB-backed so a restart can't reset it.
  const rl = store.rateStatus(
    { ipScope: 'chat_ip', globalScope: 'chat_global', perIp: MESA_PER_IP, global: MESA_GLOBAL },
    ip
  );
  if (rl.limited) {
    res.set('Retry-After', '3600');
    return res.status(429).json({
      error: rl.scope === 'ip'
        ? 'Signal saturated from your location. Stand by and try again later.'
        : 'MESA is handling heavy field traffic. Try again shortly.',
    });
  }

  // Hard spend ceiling — refuse before spending another cent if over the cap.
  const spend = store.spendStatus();
  if (spend.over) {
    console.warn(`[MESA] spend ceiling hit (${spend.window}) — refusing chat. ${JSON.stringify(store.spendSnapshot())}`);
    res.set('Retry-After', '3600');
    return res.status(503).json({ error: 'Field intelligence is offline for resupply. Try again later.' });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ error: 'MESA offline — ANTHROPIC_API_KEY not configured.' });
  }

  // Count this attempt against the budgets BEFORE the paid call, so failures/aborts
  // still cost the abuser their per-IP slot.
  store.recordEvent('chat_ip', ip);
  store.recordEvent('chat_global', ip);

  try {
    const response = await anthropic.messages.create({
      model: MESA_MODEL,
      max_tokens: MESA_MAX_TOKENS,
      system: MESA_SYSTEM,
      messages: sanitized,
    });
    // Record actual cost from the API's usage numbers for the spend ceiling.
    const u = response.usage || {};
    store.recordSpend(u.input_tokens || 0, u.output_tokens || 0);
    res.json({ content: response.content[0].text });
  } catch (err) {
    console.error('MESA error:', err.message);
    res.status(500).json({ error: 'Field intelligence offline. Signal interrupted.' });
  }
});

// ── YOUTUBE — server-side proxy (RSS primary, Data API optional) ──────────────

// Channel ID for @ModernExplorer — obtained from channel page, stable identifier
const YT_CHANNEL_ID  = 'UCi4UREaoAwK3_rPD1NYI7DA';
const YT_RSS         = `https://www.youtube.com/feeds/videos.xml?channel_id=${YT_CHANNEL_ID}`;
const YT_API         = 'https://www.googleapis.com/youtube/v3';
const YT_KEY         = process.env.YOUTUBE_API_KEY || process.env.GOOGLE_PLACES_API_KEY;
const API_REFERER    = process.env.API_REFERER || 'http://localhost:5173/';

function ytFormatViews(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function ytParseDuration(iso) {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return '';
  const h   = parseInt(m[1] || '0');
  const min = parseInt(m[2] || '0');
  const s   = parseInt(m[3] || '0');
  const mm  = String(min).padStart(h > 0 ? 2 : 1, '0');
  const ss  = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function ytTimeAgo(dateStr) {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
  if (days === 0)  return 'Today';
  if (days === 1)  return 'Yesterday';
  if (days < 7)   return `${days} days ago`;
  if (days < 14)  return '1 week ago';
  if (days < 30)  return `${Math.floor(days / 7)} weeks ago`;
  if (days < 60)  return '1 month ago';
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

// Parse YouTube RSS feed — no API key required
async function fetchYouTubeRSS() {
  let res, text;
  try {
    res  = await fetch(YT_RSS, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ModernExplorer/1.0)' }, signal: AbortSignal.timeout(10000) });
    text = await res.text();
  } catch (fetchErr) {
    throw new Error(`YouTube RSS network error: ${fetchErr.message}`);
  }

  console.log(`YouTube RSS fetch: HTTP ${res.status}, Content-Type: ${res.headers.get('content-type')}, body length: ${text.length}`);

  if (!res.ok) {
    console.error('YouTube RSS non-OK response body (first 200):', text.slice(0, 200));
    throw new Error(`YouTube RSS returned HTTP ${res.status}`);
  }

  if (!text.includes('<entry>')) {
    console.error('YouTube RSS missing <entry> tags. Body (first 500):', text.slice(0, 500));
    throw new Error('YouTube RSS feed contains no video entries');
  }

  // Pull video entries via regex — avoids needing an XML parser package
  const entries = [...text.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 3);
  if (!entries.length) throw new Error('No entries matched in YouTube RSS feed');

  return entries.map(([, block]) => {
    const getTag  = (tag) => block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`))?.[1]?.trim() ?? '';
    const getAttr = (tag, attr) => block.match(new RegExp(`<${tag}[^>]*\\s${attr}="([^"]+)"`))?.[1] ?? '';

    const videoId   = getTag('yt:videoId');
    const title     = getTag('title')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    const published = getTag('published');
    const thumbnail = getAttr('media:thumbnail', 'url') || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const link      = getAttr('link', 'href') || `https://www.youtube.com/watch?v=${videoId}`;
    const views     = getAttr('media:statistics', 'views');

    if (!videoId) console.warn('YouTube RSS: entry missing yt:videoId. Block snippet:', block.slice(0, 200));
    console.log(`  → videoId=${videoId} title="${title.slice(0, 50)}" thumbnail=${thumbnail} published=${published} link=${link}`);

    return { videoId, title, published, thumbnail, link, views };
  });
}

// Try Data API for view counts + duration (optional enhancement)
async function fetchYouTubeStats(ids) {
  if (!YT_KEY) return null;
  try {
    const res  = await fetch(
      `${YT_API}/videos?part=statistics,contentDetails&id=${ids}&key=${YT_KEY}`,
      { signal: AbortSignal.timeout(6000), headers: { Referer: API_REFERER } }
    );
    const data = await res.json();
    if (data.error) { console.warn('YouTube Data API:', data.error.message); return null; }
    return data.items || null;
  } catch { return null; }
}

let ytCache = { data: null, ts: 0 };
const YT_TTL = 30 * 60 * 1000;

app.get('/api/youtube', async (_req, res) => {
  if (ytCache.data && Date.now() - ytCache.ts < YT_TTL) return res.json(ytCache.data);

  try {
    // Primary: RSS feed — thumbnail, views, and published date all available without API key
    const rssVideos = await fetchYouTubeRSS();
    const ids       = rssVideos.map(v => v.videoId).join(',');

    // Optional: enrich with duration from Data API (view count already in RSS)
    const stats = await fetchYouTubeStats(ids);

    const videos = rssVideos.map((v, i) => {
      const stat     = stats?.find(s => s.id === v.videoId);
      const apiViews = stat ? parseInt(stat.statistics?.viewCount || '0', 10) : NaN;
      const rssViews = v.views ? parseInt(v.views, 10) : NaN;
      const viewNum  = !isNaN(apiViews) ? apiViews : !isNaN(rssViews) ? rssViews : 0;
      return {
        videoId:   v.videoId,
        title:     v.title,
        thumbnail: v.thumbnail,
        published: v.published,
        link:      v.link,
        viewCount: viewNum > 0 ? ytFormatViews(viewNum) : '',
        duration:  stat ? ytParseDuration(stat.contentDetails?.duration || '') : '',
        ago:       ytTimeAgo(v.published),
      };
    });

    ytCache = { data: videos, ts: Date.now() };
    const enhanced = stats ? 'with Data API stats' : 'RSS only (Data API unavailable or unconfigured)';
    console.log(`YouTube: cached ${videos.length} videos — ${enhanced}`);
    console.log('YouTube videos:', videos.map(v => `${v.videoId}: "${v.title.slice(0, 40)}" views=${v.viewCount}`));
    res.json(videos);
  } catch (err) {
    console.error('YouTube proxy error:', err.message, err.stack?.split('\n')[1]);
    if (ytCache.data) {
      console.log('YouTube: serving stale cache after error');
      return res.json(ytCache.data);
    }
    res.status(500).json({ error: err.message });
  }
});

// ── ANOMALY FEED — proxy helpers ─────────────────────────────────────────────

const PROXY_TTL  = 2 * 60 * 60 * 1000; // 2 hours
const FETCH_OPTS = { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' }, signal: AbortSignal.timeout(12000) };

// SLV-area cities / counties
const SLV_CITIES   = ['alamosa','monte vista','del norte','saguache','crestone','moffat','blanca','fort garland','hooper','center','san luis','antonito','la jara','manassa','romeo','conejos','capulin','villa grove','great sand dunes','baca'];
const SLV_COUNTIES = ['saguache','alamosa','costilla','conejos','rio grande','huerfano'];

// ── NUFORC scraper ────────────────────────────────────────────────────────────
async function fetchNUFORCColorado() {
  const res  = await fetch('https://nuforc.org/webreports/ndxlCO.html', FETCH_OPTS);
  const html = await res.text();
  const rows = [];
  const rowRx  = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  const cellRx = /<td[^>]*>([\s\S]*?)<\/td>/gi;
  let m;
  while ((m = rowRx.exec(html)) !== null) {
    const cells = [];
    let c;
    cellRx.lastIndex = 0;
    while ((c = cellRx.exec(m[1])) !== null) {
      cells.push(c[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim());
    }
    // NUFORC cols: status | date/time | city | state | country | shape | duration | summary | posted
    if (cells.length >= 7 && cells[3] === 'CO') {
      const city = (cells[2] || '').toLowerCase();
      if (SLV_CITIES.some(s => city.includes(s))) {
        const rawDate  = cells[1] || '';
        const dateParts = rawDate.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        const iso = dateParts ? `${dateParts[3]}-${dateParts[1]}-${dateParts[2]}` : rawDate.slice(0, 10);
        const shape = (cells[5] || '').toLowerCase();
        rows.push({
          id:       `nuforc-live-${iso}-${Math.random().toString(36).slice(2, 6)}`,
          date:     iso,
          location: `${cells[2]}, CO`,
          county:   '',
          category: shape.includes('track') || shape.includes('foot') ? 'cryptid' : 'ufo',
          shape:    cells[5] || undefined,
          summary:  cells[7] || cells[6] || '',
          source:   'NUFORC',
          lat:      undefined,
          lng:      undefined,
        });
      }
    }
  }
  return rows;
}

// ── BFRO scraper ──────────────────────────────────────────────────────────────
// BFRO county pages list reports as plain text lines:
// "August 2000 (Class A) - Description of encounter"
const BFRO_SLV_COUNTIES = ['Alamosa','Costilla','Conejos','Huerfano','Saguache'];
const MONTH_MAP = { January:'01',February:'02',March:'03',April:'04',May:'05',June:'06',
                    July:'07',August:'08',September:'09',October:'10',November:'11',December:'12',
                    Spring:'04',Summer:'07',Fall:'10',Winter:'01' };

async function fetchBFROColorado() {
  const results = await Promise.allSettled(
    BFRO_SLV_COUNTIES.map(async (county) => {
      const res  = await fetch(
        `https://www.bfro.net/GDB/show_county_reports.asp?state=co&county=${county}`,
        FETCH_OPTS
      );
      const html = await res.text();
      const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
      const reports = [];
      // Pattern: "Month Year (Class X) - Description"
      const rx = /((?:January|February|March|April|May|June|July|August|September|October|November|December|Spring|Summer|Fall|Winter)\s+\d{4})\s+\(Class\s+([ABC])\)\s+-\s+([^(]{20,})/g;
      let m;
      while ((m = rx.exec(text)) !== null) {
        const [, dateStr, cls, desc] = m;
        const yr  = (dateStr.match(/\d{4}/) || ['0000'])[0];
        const mon = MONTH_MAP[(dateStr.match(/^(\w+)/) || ['','Jan'])[1]] || '01';
        reports.push({
          id:       `bfro-${county.toLowerCase()}-${yr}-${Math.random().toString(36).slice(2,6)}`,
          date:     `${yr}-${mon}-01`,
          location: `${county} County, CO`,
          county:   `${county} County`,
          category: 'cryptid',
          shape:    `Class ${cls}`,
          summary:  desc.trim(),
          source:   'BFRO',
          lat:      undefined,
          lng:      undefined,
        });
      }
      return reports;
    })
  );
  return results
    .filter(r => r.status === 'fulfilled')
    .flatMap(r => r.value);
}

// ── Per-source caches ─────────────────────────────────────────────────────────
let ufoCache  = { data: null, ts: 0 };
let bfroCache = { data: null, ts: 0 };

app.get('/api/ufo-reports', async (_req, res) => {
  if (ufoCache.data && Date.now() - ufoCache.ts < PROXY_TTL) return res.json(ufoCache.data);
  try {
    const reports = await fetchNUFORCColorado();
    ufoCache = { data: reports, ts: Date.now() };
    console.log(`NUFORC proxy: ${reports.length} SLV reports fetched`);
    res.json(reports);
  } catch (err) {
    console.warn('NUFORC proxy failed:', err.message);
    res.json(ufoCache.data || []);
  }
});

app.get('/api/bigfoot-reports', async (_req, res) => {
  if (bfroCache.data && Date.now() - bfroCache.ts < PROXY_TTL) return res.json(bfroCache.data);
  try {
    const reports = await fetchBFROColorado();
    bfroCache = { data: reports, ts: Date.now() };
    console.log(`BFRO proxy: ${reports.length} SLV reports fetched`);
    res.json(reports);
  } catch (err) {
    console.warn('BFRO proxy failed:', err.message);
    res.json(bfroCache.data || []);
  }
});

// Real documented SLV reports — baseline fallback
const BASELINE_REPORTS = [
  { id:'nuforc-1967-003', date:'1967-09-03', location:'Near Crestone, CO', county:'Saguache County',
    category:'ufo', summary:'Three house-sized balls of fire descended vertically then accelerated horizontally, covering estimated 40 miles in 3–4 seconds. Multiple witnesses in adjacent counties corroborated. Reported to NUFORC.',
    source:'NUFORC', lat:37.99, lng:-105.69 },
  { id:'historical-snippy', date:'1967-09-09', location:'King Ranch, Alamosa County, CO', county:'Alamosa County',
    category:'mutilation', summary:'Appaloosa mare Lady (Snippy) found with head and neck stripped to bone with surgical precision. Zero blood at scene. Tracks ended 100 feet from the carcass. Superior Court judge and wife reported three reddish-orange rings in triangular formation the same evening. First formally documented large-animal mutilation in history.',
    source:'Historical Record / NUFORC', lat:37.47, lng:-105.87 },
  { id:'nuforc-1997-001', date:'1997-06-20', location:'West of Alamosa, CO', county:'Alamosa County',
    category:'ufo', summary:'Bright silverish-white light 5 degrees above horizon with occasional red flashes, observed approximately 50 miles northwest of Alamosa for 20+ minutes. No conventional aircraft explanation.',
    source:'NUFORC', lat:37.47, lng:-106.10 },
  { id:'nuforc-1998-001', date:'1998-02-13', location:'Crestone, CO', county:'Saguache County',
    category:'ufo', summary:'Large amber light observed at the top of the Sangre de Cristo range, approximately 10,000 feet elevation. Stationary for several minutes then moved laterally before disappearing.',
    source:'NUFORC', lat:37.99, lng:-105.69 },
  { id:'nuforc-1998-002', date:'1998-12-09', location:'Alamosa, CO', county:'Alamosa County',
    category:'ufo', summary:'Police officer on routine patrol observed oval-shaped object while traveling northbound. Object emitted no sound. Filed formal report with agency. NUFORC corroborated.',
    source:'NUFORC', lat:37.47, lng:-105.87 },
  { id:'bfro-2000-blanca', date:'2000-08-01', location:'Blanca Peak, CO', county:'Alamosa / Costilla County',
    category:'cryptid', summary:'Two ATV operators encountered a large bipedal creature on the Blanca Massif. Filed formal report with the Bigfoot Field Researchers Organization. Described as very large, moving on two legs, covered in dark hair. BFRO investigation confirmed credible witnesses.',
    source:'BFRO', lat:37.57, lng:-105.49 },
  { id:'obrien-2002-001', date:'2002-07-15', location:'San Luis Valley, CO', county:'Saguache County',
    category:'mutilation', summary:'Cattle mutilation report documented by field investigator Christopher O\'Brien. Classic presentation: surgical incisions, bloodless, selective organ removal. Third documented case in county in 18 months.',
    source:"O'Brien Field Archives", lat:37.80, lng:-105.95 },
  { id:'nuforc-2003-001', date:'2003-04-22', location:'Alamosa, CO', county:'Alamosa County',
    category:'ufo', summary:'Formation of three orange spheres observed moving in triangular formation at low altitude over the valley floor. Witnessed by two residents independently. Duration approximately 4 minutes.',
    source:'NUFORC', lat:37.47, lng:-105.87 },
  { id:'nuforc-2008-001', date:'2008-09-14', location:'Monte Vista, CO', county:'Rio Grande County',
    category:'ufo', summary:'Disc-shaped craft with pulsing white perimeter lights observed hovering for approximately 8 minutes before accelerating vertically at extreme speed. No sound reported.',
    source:'NUFORC', lat:37.58, lng:-106.15 },
  { id:'bfro-2010-001', date:'2010-06-03', location:'Sangre de Cristo Range, CO', county:'Saguache County',
    category:'cryptid', summary:'Backpacker at 11,200 feet elevation reported large bipedal figure crossing open talus field above treeline. Observed for approximately 90 seconds through binoculars at 200-yard distance. Filed with BFRO.',
    source:'BFRO', lat:38.10, lng:-105.60 },
  { id:'nuforc-2014-001', date:'2014-03-09', location:'Saguache, CO', county:'Saguache County',
    category:'ufo', summary:'Multiple residents reported a hovering white light that changed to amber then red before disappearing. Estimated altitude 500–800 feet. No aircraft in FAA records for the area at that time.',
    source:'NUFORC', lat:38.09, lng:-106.14 },
  { id:'obrien-2016-001', date:'2016-10-29', location:'Baca Grande, CO', county:'Saguache County',
    category:'paranormal', summary:'Property owner reported unusual electromagnetic interference — watches stopping, vehicle electronics malfunctioning — along with strong infrasound sensations and two nights of anomalous amber lights on the adjacent ridge. Documented by O\'Brien.',
    source:"O'Brien Field Archives", lat:37.95, lng:-105.65 },
  { id:'nuforc-2018-001', date:'2018-07-04', location:'Hooper, CO', county:'Alamosa County',
    category:'ufo', summary:'UFO Watchtower on-site report: triangular craft with lights at each vertex traversed from north to south in approximately 6 seconds. Estimated size: larger than commercial aircraft. Logged as one of 304+ documented sightings at this location.',
    source:'NUFORC / UFO Watchtower Log', lat:37.76, lng:-106.03 },
  { id:'nuforc-2019-001', date:'2019-04-17', location:'Alamosa, CO', county:'Alamosa County',
    category:'ufo', summary:'Two witnesses observed a bright orange sphere follow their vehicle for approximately 1.4 miles along Highway 160. Object matched vehicle speed before stopping and hovering. Mirrors the pattern of a 1994 documented encounter in the same corridor.',
    source:'NUFORC', lat:37.47, lng:-105.87 },
  { id:'bfro-2019-utm', date:'2019-09-01', location:'Near Ute Mountain, CO', county:'Costilla County',
    category:'cryptid', summary:'Two hunters encountered two extremely tall hooded figures with oversized heads at close range. Before departing the area, witnesses also found a 50–60 foot structure of unknown origin in the wilderness. "We\'re a couple of guys that don\'t believe in much. But we believe now." Filed with BFRO.',
    source:'BFRO', lat:37.35, lng:-105.35 },
  { id:'nuforc-2021-001', date:'2021-08-22', location:'Del Norte, CO', county:'Rio Grande County',
    category:'ufo', summary:'Retired sheriff\'s deputy reported a rapidly moving light that executed a 90-degree turn at speed estimated in excess of Mach 3 based on angular velocity. No sonic boom. Object disappeared over Blanca Peak direction.',
    source:'NUFORC', lat:37.68, lng:-106.35 },
  { id:'nuforc-2022-001', date:'2022-06-11', location:'Crestone, CO', county:'Saguache County',
    category:'ufo', summary:'Three residents in separate locations independently reported the same large green fireball descending over the Sangre de Cristos at 11:47 PM. Object appeared to decelerate before disappearing behind the ridge. No meteor shower active.',
    source:'NUFORC', lat:37.99, lng:-105.69 },
  { id:'nuforc-2023-001', date:'2023-02-28', location:'Alamosa County, CO', county:'Alamosa County',
    category:'mutilation', summary:'Rancher discovered bovine with precision incisions to jaw, left ear, and rectum. No tracks, no blood, no signs of predator activity. Sheriff\'s office responded. Case documented by county animal control and filed with NUFORC.',
    source:'NUFORC', lat:37.51, lng:-105.72 },
  { id:'nuforc-2024-001', date:'2024-03-15', location:'Hooper, CO', county:'Alamosa County',
    category:'ufo', summary:'Amber sphere observed hovering over irrigated fields east of the UFO Watchtower for 12 minutes. Photographed by two witnesses. Object descended to approximately 200 feet altitude then vanished without accelerating.',
    source:'NUFORC', lat:37.76, lng:-106.03 },
  { id:'nuforc-2024-002', date:'2024-09-07', location:'Saguache, CO', county:'Saguache County',
    category:'paranormal', summary:'Resident reported cattle acting erratically for 3 days preceding discovery of a 28-foot flattened circle in adjacent alfalfa field. No mechanical equipment access. Plants were bent, not broken. Filed with NUFORC and MUFON.',
    source:'NUFORC / MUFON', lat:38.09, lng:-106.14 },
];

// Combined feed cache (1 hour TTL)
let feedCache = { data: null, ts: 0 };
const FEED_TTL = 60 * 60 * 1000;

app.get('/api/anomaly-feed', async (_req, res) => {
  if (feedCache.data && Date.now() - feedCache.ts < FEED_TTL) return res.json(feedCache.data);

  // Fetch NUFORC and BFRO in parallel, server-side (no CORS)
  const [ufoResult, bfroResult] = await Promise.allSettled([
    fetchNUFORCColorado(),
    fetchBFROColorado(),
  ]);
  const live = [
    ...(ufoResult.status  === 'fulfilled' ? ufoResult.value  : []),
    ...(bfroResult.status === 'fulfilled' ? bfroResult.value : []),
  ];
  if (ufoResult.status  === 'rejected') console.warn('NUFORC fetch failed:', ufoResult.reason?.message);
  if (bfroResult.status === 'rejected') console.warn('BFRO fetch failed:',   bfroResult.reason?.message);

  // Merge with baseline, deduplicate, sort newest first
  const seen = new Set();
  const merged = [...live, ...BASELINE_REPORTS].filter(r => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  }).sort((a, b) => (b.date > a.date ? 1 : -1));

  feedCache = { data: merged, ts: Date.now() };
  console.log(`Anomaly feed: ${live.length} live + ${BASELINE_REPORTS.length} baseline = ${merged.length} total`);
  res.json(merged);
});

// ── GOOGLE REVIEWS ───────────────────────────────────────────────────────────

let reviewsCache = { data: null, ts: 0 };
const REVIEWS_TTL = 60 * 60 * 1000; // 1 hour

app.get('/api/reviews', async (_req, res) => {
  const PLACE_ID = process.env.GOOGLE_PLACE_ID;
  const API_KEY  = process.env.GOOGLE_PLACES_API_KEY;

  // Return empty gracefully when not configured — frontend falls back to CTA
  if (!PLACE_ID || !API_KEY) {
    return res.json({ reviews: [], rating: 0, total: 0, configured: false });
  }

  if (reviewsCache.data && Date.now() - reviewsCache.ts < REVIEWS_TTL) {
    return res.json(reviewsCache.data);
  }

  try {
    // Places API (New) — place details with reviews
    const resp = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(PLACE_ID)}`,
      {
        headers: {
          'X-Goog-Api-Key':   API_KEY,
          'X-Goog-FieldMask': 'id,displayName,rating,userRatingCount,reviews',
          'Referer':           API_REFERER,
        },
        signal: AbortSignal.timeout(8000),
      }
    );
    const json = await resp.json();

    if (json.error) {
      console.warn('Places API (New) error:', json.error.status, json.error.message?.slice(0, 120));
      return res.json({ reviews: [], rating: 0, total: 0, configured: true, error: json.error.status });
    }

    // Map Places API (New) response shape to our interface
    const data = {
      configured: true,
      rating:  json.rating         || 0,
      total:   json.userRatingCount || 0,
      reviews: (json.reviews || []).map(r => ({
        author: r.authorAttribution?.displayName  || 'Anonymous',
        url:    r.authorAttribution?.uri           || '',
        photo:  r.authorAttribution?.photoUri      || '',
        rating: r.rating                           || 5,
        ago:    r.relativePublishTimeDescription   || '',
        time:   r.publishTime ? Math.floor(new Date(r.publishTime).getTime() / 1000) : 0,
        text:   r.text?.text || r.originalText?.text || '',
      })),
    };

    reviewsCache = { data, ts: Date.now() };
    console.log(`Reviews cached: ${data.reviews.length} reviews, ${data.rating}★ (${data.total} total)`);
    res.json(data);
  } catch (err) {
    console.error('Reviews fetch error:', err.message);
    res.json({ reviews: [], rating: 0, total: 0, configured: true, error: err.message });
  }
});

// Loopback-only: nginx reverse-proxies to 127.0.0.1:PORT; never bind 0.0.0.0.
const HOST = process.env.HOST || "127.0.0.1";
app.listen(PORT, HOST, () => console.log(`API server → http://${HOST}:${PORT}`));
