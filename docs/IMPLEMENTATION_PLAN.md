# Implementation Plan — izone

A phased, vertical-slice roadmap for building izone with Claude Code. Each phase
is sized to be demoable and releasable. **Build slices end-to-end** (spec →
backend → web → mobile → tests) rather than one layer at a time.

Legend: 🟦 backend · 🟩 web · 🤖 android · 🍎 ios · 🔒 security/clinical · ⚙️ infra

---

## Phase 0 — Foundations (the walking skeleton)

> Goal: an empty-but-real monorepo where a trivial request travels from every
> client to the API and back, with CI green. No product features yet.

- ⚙️ `npx create-nx-workspace izone` (integrated, pnpm). Add `@nx/nest`, `@nx/next`.
- ⚙️ Scaffold `apps/api`, `apps/web` in the monorepo. Create the **separate**
  `izone-android` (Compose) and `izone-ios` (SwiftUI) repos.
- 🟦 NestJS bootstrapped: config module, health check, Prisma connected to Postgres,
  Redis connected, structured logging with PHI redaction layer.
- 🔑 **Contract pipeline**: `libs/shared/api-contract/openapi.yaml` with one
  `GET /health` op; wire `nx run api-contract:generate` (NestJS DTOs + TS web client)
  and `nx run api-contract:publish` (immutable versioned artifact). In each native
  repo wire `update-contract` + the native generator. Spectral lint + `oasdiff` in
  CI. _This must work before anything else._
- 🟩 Next.js App Router shell, design tokens ported from the blueprint into
  `libs/web/ui`, TanStack Query provider, calls `/health` via generated client.
- 🤖🍎 Native apps render one screen that calls `/health` via their generated clients.
- ⚙️ CI: monorepo runs `nx affected -t lint test build`; each native repo runs its
  own pipeline (Gradle / Xcode) + `update-contract` against the pinned version.
  PR templates; branch protection on all three repos.

**Exit criteria:** every platform shows live data from one endpoint; CI is green on
all three repos; `api-contract:publish` produces a versioned artifact the native
repos can pin and regenerate from.

---

## Phase 1 — Auth + Intake & Screening 🔒 (the reference slice)

> The most important phase. It proves the full pipeline **and** establishes the
> clinical-safety patterns every later phase reuses. Do this slice carefully — it
> is the template (see the `izone-vertical-slice` skill).

- 🔒 **Auth:** registration with informed-consent capture, login, JWT access+refresh
  with rotation, server-side session registry, password rules, rate limiting.
- 🟦 `screening` module: serve GAD-7 and PHQ-9 item sets; accept responses; **score
  server-side** into severity bands; persist immutable `Assessment` records.
- 🔒 `safety` module v1: deterministic **PHQ-9 Q9 risk detection** + severity-band
  triage; emit append-only `RiskEvent`; return a `safetyAction` in the response.
- 🟦 Results endpoint returns plain-language band + recommended next path.
- 🟩🤖🍎 Onboarding UI on all clients: consent → GAD-7 (one item per card) → PHQ-9 →
  **Safety check overlay when Q9 > 0** → results & explainer → goals & preferences.
- 🔒 The persistent **"Get help now"** affordance ships now and appears on every
  authenticated screen from here on.
- ✅ Tests: scoring unit tests across all bands; Q9-triggers-safety contract test;
  auth e2e; accessibility pass on the screening flow.

**Exit criteria:** a user can sign up, complete both assessments, and be correctly
routed — including the crisis path — on web and both native apps.

---

## Phase 2 — Care Matching & Profiles

- 🟦 `matching`: ranking from assessment + goals + preferences + availability +
  specialty; therapist profile data; browse/filter; re-match.
- 🟩🤖🍎 Matches list, therapist profile (credentials, modalities, intro video),
  browse/filter, "choose therapist".
- ✅ Ranking determinism tests; profile rendering; empty/edge states.

**Exit criteria:** a screened user receives a ranked shortlist and can select a therapist.

---

## Phase 3 — Booking & Scheduling

- 🟦 `sessions` (booking half): availability in the member's timezone, create/confirm,
  reschedule/cancel policy, reminders via BullMQ (email/push/SMS), pre-session prep prompt.
- 🟩🤖🍎 Calendar/slot picker, confirm + add-to-calendar, upcoming list, reschedule/cancel.
- ✅ Timezone correctness tests; reminder scheduling; >24h vs no-show branches.

**Exit criteria:** a user books, reschedules, and cancels a session and receives reminders.

---

## Phase 4 — Sessions: messaging then live 🔒

> Split deliberately: async messaging is lower-risk and ships first; live video is
> harder (media infra, BAA) and comes second.

- 🟦 `messaging`: async member↔therapist threads, response-time expectations,
  encrypted message bodies, attachments policy.
- 🟦 `sessions` (live half): WS signaling gateway; integrate managed WebRTC SFU
  (BAA-signed); waiting room + device check; in-session discreet safety button;
  post-session recap + assigned work.
- 🟩🤖🍎 Messaging thread UI; live session room (video + live chat); recap view.
- ✅ Message encryption round-trip; signaling integration tests; reconnection handling.

**Exit criteria:** a member and therapist hold a live session and exchange async messages.

---

## Phase 5 — Self-Guided Tools

- 🟦 `tools`: daily mood check-in, guided + freeform journaling (encrypted),
  exercise library (CBT/breathing/grounding, filter by duration),
  therapist-assigned work that flows back to session notes.
- 🟩🤖🍎 15-second mood check-in, journal (guided/free), exercise player, "assigned to you".
- ✅ Privacy-by-default tests (entries private unless shared); streak-free design verified.

**Exit criteria:** a user logs mood, journals, completes an exercise; therapist can assign work.

---

## Phase 6 — Progress & Insights

- 🟦 `progress`: symptom trends from assessments, mood/habit patterns, re-assessment
  cadence (2–4 wk prompts), shareable summary + PDF export.
- 🟩🤖🍎 Encouraging (never shaming) dashboard, trend charts, re-assessment prompt,
  share-to-therapist / export.
- ✅ Trend math tests; re-assessment scheduling; export contains no excess PHI.

**Exit criteria:** a user sees progress over time, re-assesses, and exports a summary.

---

## Phase 7 — Subscription & Billing

- 🟦 `billing`: plans (Messaging / Messaging+Live / Intensive), payment provider
  (Stripe, BAA), insurance/EAP eligibility, financial-aid path, pause/change/cancel.
- 🟩🤖🍎 Plan selection (shown _after_ matches), checkout, manage subscription.
- ✅ No-dark-pattern check (cancel == subscribe friction); webhook idempotency; proration.

**Exit criteria:** a user subscribes, pays, and can pause/cancel frictionlessly.

---

## Phase 8 — Safety hardening & launch readiness 🔒

- 🔒 Personal **safety plan** builder (member + therapist), one tap from any screen.
- 🔒 Full crisis routing: hotline/text-line per region, escalation paths reviewed
  **with licensed clinicians + legal**.
- 🔒 Security review: pen-test, audit-log completeness, data-retention/erasure
  (GDPR/CCPA), BAA inventory for every vendor, incident-response runbook.
- ⚙️ Performance, load test on live sessions, accessibility audit (WCAG 2.2 AA),
  app-store privacy disclosures.

**Exit criteria:** clinical + legal sign-off; security review passed; stores approved.

---

## Sequencing notes

- Phases 0–1 are strictly sequential and foundational. Don't rush them.
- Phases 2–7 can overlap once the slice pattern is established, but **finish each
  slice across all clients** before declaring it done.
- Phase 8 work (safety, security, a11y) is _also_ threaded through every phase —
  it's collected here only for the final gate, not deferred to the end.
- Re-validate clinical thresholds and crisis copy with licensed clinicians at the
  start of Phase 1 and again before launch. These are not engineering decisions.
