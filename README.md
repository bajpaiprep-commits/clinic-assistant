# Mediqo — AI Clinic Front-Desk Assistant

A calm, production-ready web application for clinic front-desk operations, AI symptom triage intake, doctor scheduling, automated WhatsApp/SMS reminders, and multi-location network analytics.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fbajpaiprep-commits%2Fclinic-assistant)

## Commercial Model

- **Product:** Clinic assistant (`Mediqo`)
- **Initial Sales Model — Clinic Pilot:** ₹18,000 / 4-week pilot for 1 clinic (WhatsApp booking & AI triage setup)
- **Recurring Model — Per-Clinic Subscription:** ₹9,500 / clinic / month (unlimited doctors & automated reminders)
- **Expansion Opportunity — Multi-Location Healthcare Network:** Centralized scheduling, cross-branch EHR analytics, corporate tie-ups, and volume discounting

## Key Features

1. **Multi-Location Branch Switcher:** Instant switching between *Indiranagar Main* (`BLR-IND-01`), *Koramangala Annex* (`BLR-KRM-02`), and *Whitefield Clinic* (`BLR-WFD-03`).
2. **Today's Queue:** Live patient tokens, triage urgency badges, KPI summary (*Waiting*, *In Consultation*, *Completed*, *No-Show Risk*), doctor filter chips, one-click status flow (**Check In → Start Visit → Complete** or **Mark No-Show** with automatic missed-visit recovery reminder trigger), **Walk-in Registration** modal, and **Export Queue CSV**.
3. **AI Triage Intake:** Interactive symptom screening simulator (age, chief complaint, duration, severity, red-flag toggles) outputting instant urgency tier (*Routine / Priority / Urgent*), clinical reasoning, recommended doctor & next open slot, pre-visit prep checklist, WhatsApp summary preview, and **Book Recommended Slot**.
4. **Appointments:** Doctor-grouped day schedule with status filtering, slot booking modal, reschedule/cancel actions, and one-click send-to-queue check-in.
5. **Reminders:** Editable WhatsApp/SMS automation rules (*24h Confirmation*, *2h Arrival Nudge*, *Missed-Visit Recovery*, *Post-Visit Feedback*) with toggle switches, variable chip insertion, live preview, and **Send Test Reminder** delivery log simulator.
6. **Network & Pricing:** Cross-branch SVG utilization vs. no-show reduction chart, roll-up comparison table, 3-stage commercial model, INR `₹` / USD `$` currency toggle, interactive ROI & expansion calculator, and **Launch 4-Week Clinic Pilot** modal persisted to `localStorage`.
7. **Reset Demo Data:** Restores clean initial sample state across all branches anytime.

## Tech Stack

- Semantic HTML5 (`index.html`)
- Vanilla CSS3 with custom properties (`styles.css`) — calm clinical daylight palette (`#F4F7F6`, `#FFFFFF`, `#0D9488`, `#115E59`, `#102221`, `#E05A47`, `#C27803`) with `Figtree` and `JetBrains Mono`
- Zero-dependency Vanilla JavaScript (`data.js`, `app.js`) with `localStorage` persistence
- Ready for static hosting on Vercel (`vercel.json`)

## Local Preview

Open `index.html` directly in any modern browser, or serve locally:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Syntax Verification

```bash
node --check data.js && node --check app.js
```
