# Mediqo — Clinic Front-Desk Administrative Assistant

A calm, multi-location web application demo for clinic front-desk administration, structured intake & routing, doctor scheduling, automated WhatsApp/SMS reminders, and multi-location network analytics.

**Live Demo:** [https://clinic-assistant-dun.vercel.app](https://clinic-assistant-dun.vercel.app)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fbajpaiprep-commits%2Fclinic-assistant)

## Clinical Safety & Demo Status

> **Administrative demo only — not a medical device or clinical tool.**

- **Zero real patient data:** All patient names, phone numbers, visit reasons, queues, schedules, and analytics are synthetic sample data persisted locally in your browser via `localStorage`. Do not enter real patient health information (PHI/PII).
- **No autonomous diagnosis or clinical triage:** Mediqo does **not** diagnose conditions, perform clinical triage, assign medical urgency, or recommend treatment.
- **Human-reviewed escalation:** All routing priorities (`Routine`, `Priority`, `Urgent`) and escalation flags in **Admin Intake & Routing** are administrative workflow prompts that require clinic staff / clinician review. For emergencies, call **108 / 112** immediately.

## Production Roadmap

Before any live clinic deployment—and prior to introducing any clinical feature—the following controls are required:

- **Patient consent & notices:** Explicit digital consent capture, opt-in messaging preferences, and purpose-limitation notices for intake and WhatsApp/SMS reminders.
- **DPDP & healthcare privacy:** Compliance with India's Digital Personal Data Protection (DPDP) Act and applicable healthcare data-privacy requirements, including retention limits and deletion workflows.
- **Role-based access control (RBAC):** Authenticated staff accounts with least-privilege permissions separated across reception, nursing, clinician, and branch-admin roles.
- **Audit logs:** Immutable audit trail recording queue state changes, booking edits, escalation flags, CSV exports, and reminder deliveries.
- **Encrypted storage:** Backend persistence with encryption in transit (TLS) and at rest, replacing browser `localStorage`.
- **Clinical validation & regulatory review:** Formal clinical validation, clinician-in-the-loop governance, and applicable medical-device/regulatory review before enabling any clinical decision-support or triage capability.

## Commercial Model

- **Product:** Clinic front-desk administrative assistant (`Mediqo`)
- **Initial Sales Model — Clinic Pilot:** ₹18,000 / 4-week pilot for 1 clinic (WhatsApp booking & administrative intake setup)
- **Recurring Model — Per-Clinic Subscription:** ₹9,500 / clinic / month (unlimited doctors & automated reminders)
- **Expansion Opportunity — Multi-Location Healthcare Network:** Centralized scheduling, cross-branch operational analytics, corporate tie-ups, and volume discounting

## Key Features

1. **Multi-Location Branch Switcher:** Instant switching between *Indiranagar Main* (`BLR-IND-01`), *Koramangala Annex* (`BLR-KRM-02`), and *Whitefield Clinic* (`BLR-WFD-03`).
2. **Today's Queue:** Live patient tokens, staff-reviewed routing priority badges, KPI summary (*Waiting*, *In Consultation*, *Completed*, *No-Show Risk*), doctor filter chips, one-click status flow (**Check In → Start Visit → Complete** or **Mark No-Show** with automatic missed-visit recovery reminder trigger), **Walk-in Registration** modal, and **Export Queue CSV**.
3. **Admin Intake & Routing:** Interactive front-desk administrative intake simulator (age band, visit category, reported duration, optional discomfort note, escalation flag checkboxes) with a prominent non-clinical notice, outputting staff-reviewed routing priority, suggested department/doctor & next open slot, front-desk prep checklist, WhatsApp summary preview, and **Book Suggested Slot**.
4. **Appointments:** Doctor-grouped day schedule with status filtering, slot booking modal, reschedule/cancel actions, and one-click send-to-queue check-in.
5. **Reminders:** Editable WhatsApp/SMS automation rules (*24h Confirmation*, *2h Arrival Nudge*, *Missed-Visit Recovery*, *Post-Visit Feedback*) with toggle switches, variable chip insertion, live preview, and **Send Test Reminder** delivery log simulator.
6. **Network & Pricing:** Cross-branch SVG utilization vs. no-show reduction chart, roll-up comparison table, 3-stage commercial model, INR `₹` / USD `$` currency toggle, interactive ROI & expansion calculator, and **Launch 4-Week Clinic Pilot** modal persisted to `localStorage`.
7. **Reset Demo Data:** Restores clean initial sample state across all branches anytime.

## Tech Stack

- Semantic HTML5 (`index.html`)
- Vanilla CSS3 with custom properties (`styles.css`) — calm clinical daylight palette (`#F4F7F6`, `#FFFFFF`, `#0D9488`, `#115E59`, `#102221`, `#E05A47`, `#C27803`) with `Figtree` and `JetBrains Mono`
- Zero-dependency Vanilla JavaScript (`data.js`, `app.js`) with `localStorage` persistence
- Ready for static hosting on Vercel (`vercel.json`) with security headers including CSP

## Local Preview

Open `index.html` directly in any modern browser, or serve locally:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Syntax Verification

```bash
node --check data.js && node --check app.js && jq empty vercel.json
```
