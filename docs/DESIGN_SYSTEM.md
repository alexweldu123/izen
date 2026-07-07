# izone Design System — Accessibility-First

izone is a **clinical mental-health / telehealth** product. Its users may be
distressed, fatigued, on medication, using assistive technology, or in crisis.
Accessibility here is not polish — it is a **clinical safety requirement**. This
system targets **WCAG 2.2 AA as the floor, AAA where reasonable**, and is tuned
to feel calm, steady, and unhurried.

Stack: **React 19 + Vite 6 + Tailwind CSS v4 + react-router 7 + TypeScript**
(`@izone/web`). Dark mode is class-based (`.dark` on `<html>`) and already wired
via `src/lib/theme.ts` (light / dark / system) with a pre-paint FOUC guard.

> This document is the source of truth for visual/interaction decisions. Brand
> hue (calming **teal** primary + warm **amber** accent) is intentional and
> pre-existing — this system keeps it and adds a contrast-verified semantic
> layer on top.

---

## 1. Principles (in priority order)

1. **Accessibility is non-negotiable.** Contrast, focus, keyboard, motion,
   labels. If a choice trades these for aesthetics, the choice is wrong.
2. **Low arousal by default.** Cool teals, soft canvases, no neon, restrained
   motion. The UI should never feel alarming — except deliberate crisis affordances.
3. **One primary action per screen.** Reduce cognitive load. Secondary actions
   are visually subordinate.
4. **Predictable & forgiving.** Confirm destructive actions, allow undo, never
   lose user input (drafts), keep navigation consistent.
5. **Calm crisis affordances.** "Get help now" / crisis resources must be
   reachable and clear, but not panic-inducing.

---

## 2. Color tokens (WCAG-verified)

All pairs below were computed (sRGB relative luminance, WCAG formula). Tokens
live in `apps/web/src/index.css` as `--ds-*` runtime variables, exposed to
Tailwind as semantic utilities. **Never hardcode hex in components — use the tokens.**

### Semantic tokens

Dark mode is a **layered elevation ramp**, not a single flat grey: a deep
desaturated base with progressively lighter surfaces. This gives modern depth
_and_ keeps `surface` ≠ `muted` so hover/fill states stay visible (an earlier
version collapsed both to slate-800, making surface-on-muted hovers invisible).
Dark neutrals are **teal-tinted (hue ≈197°)** — an earlier blue-navy ramp made
the brand teal sit on a clashing undertone; the current ramp harmonizes with it.

| Token (utility)                  | Light                 | Dark                  | Use for                                    |
| -------------------------------- | --------------------- | --------------------- | ------------------------------------------ |
| `background`                     | `#f8fafc`             | `#0a1114`             | App canvas (deep base)                     |
| `surface`                        | `#ffffff`             | `#121c22`             | Cards, sheets, modals (elevation 1)        |
| `foreground`                     | `#0f172a`             | `#eef4f4`             | Primary text                               |
| `muted` (fill)                   | `#f1f5f9`             | `#1f303a`             | Subtle fills, **hover rows** (elevation 2) |
| `muted-foreground`               | `#475569`             | `#9db3bc`             | Secondary/help text                        |
| `border`                         | `#e2e8f0`             | `#294049`             | Dividers, card edges (decorative)          |
| `border-strong`                  | `#64748b`             | `#647e8b`             | Inputs & controls (meets 3:1)              |
| `ring`                           | `#0f766e`             | `#2dd4bf`             | Focus outline                              |
| `action` / `on-action`           | `#0f766e` / `#fff`    | `#2dd4bf` / `#041a18` | **Primary interactive** (buttons, links)   |
| `destructive` / `on-destructive` | `#dc2626` / `#fff`    | `#dc2626` / `#fff`    | Delete, crisis-danger                      |
| `success` / `on-success`         | `#15803d` / `#fff`    | same                  | Confirmations                              |
| `warning` / `on-warning`         | `#fbbf24` / `#0f172a` | same                  | Caution chips (**dark text only**)         |

### Elevation & depth

| Token (utility)      | Value                   | Use for                             |
| -------------------- | ----------------------- | ----------------------------------- |
| `shadow-elevated`    | soft two-layer shadow   | Resting cards, buttons (light mode) |
| `shadow-elevated-lg` | larger two-layer shadow | Hover/raised state, popovers        |

- **Light mode** conveys depth with soft layered shadows + a lifted white
  surface over the slate-50 canvas.
- **Dark mode** shadows are nearly invisible, so depth comes from the
  **elevation ramp** (bg → surface → muted) plus `border`. Don't rely on shadow
  alone in dark — keep a `border` on cards.
- Motion is restrained: cards lift `-translate-y-0.5` on hover, buttons press
  `active:scale-[0.98]`. Both are GPU transforms (no layout shift) and collapse
  to instant under `prefers-reduced-motion`.
- `color-scheme` is set per theme so native controls, scrollbars, and form
  widgets match light/dark automatically.

### Verified contrast ratios

| Pair                                     | Ratio          | Level    |
| ---------------------------------------- | -------------- | -------- |
| Body text on background (light)          | 17.06:1        | AAA      |
| Body text on surface (dark)              | 15.54:1        | AAA      |
| `muted-foreground` on bg (light)         | 7.24:1         | AAA      |
| `muted-foreground` on surface (dark)     | 7.91:1         | AAA      |
| White on `action` teal-700 (light)       | 5.47:1         | AA       |
| `on-action` on `action` teal-400 (dark)  | 9.67:1         | AAA      |
| `action` link teal-700 on white (light)  | 5.47:1         | AA       |
| `action` link teal-400 on surface (dark) | 9.29:1         | AAA      |
| White on `destructive` red-600           | 4.83:1         | AA       |
| White on `success` green-700             | 5.02:1         | AA       |
| slate-900 on `warning` amber-400         | 10.69:1        | AAA      |
| `border-strong` on bg (light / dark)     | 3.6:1 / 4.44:1 | UI 3:1 ✓ |
| `border-strong` on muted (dark)          | 3.18:1         | UI 3:1 ✓ |
| `ring` teal-400 on bg (dark)             | 10.23:1        | UI 3:1 ✓ |

### ⛔ Banned combinations (they fail and look fine in dev)

- **White text on `primary-600` (teal-600)** → 3.74:1, FAILS AA. Use `action`.
- **White text on `accent`/amber** (any shade ≤600) → ≤3.19:1, FAILS. Amber is
  **dark-text-only**; use it for chips/badges/highlights, never a white-text button.
- **Gray-on-gray** (e.g. slate-400 text on white) → below 4.5:1 for body text.
- Pure `#fff` text on pure `#000` — avoided intentionally (halation/glare).

The raw `primary-*` and `accent-*` scales still exist for tints, borders, and
illustration — but for **text/CTAs always go through `action` / `destructive` / etc.**

---

## 3. Typography

Two roles, two stacks:

- **Body & UI text — system sans** (`--font-sans` → `font-sans`, the default).
  Fast, no web-font FOIT, and respects the user's OS font (including
  dyslexia-friendly overrides). For body copy in a clinical tool this beats any
  web font: no layout shift, no network dependency, maximal legibility.
- **Display headings — Fraunces** (`--font-display` → `font-display`). A warm
  serif used **only** for large headings (h1/h2) on marketing and auth surfaces
  (landing, login, register) to signal human warmth. Loaded in `index.html` via
  Google Fonts with `display=swap` and weights limited to **500/600** — so use
  `font-semibold`, not `font-bold`, on `font-display` headings (700 isn't
  loaded and would faux-bold). Georgia is the metric fallback. Never use it for
  body text, labels, clinical data, or anything below ~20px.

- **Body minimum 16px** (never below; 16px also prevents iOS input auto-zoom).
- **Line-height 1.5–1.75** for body; supports cognitive accessibility.
- **Line length 60–75 chars** desktop, 35–60 mobile.
- **Weight for hierarchy:** 600–700 headings, 500 labels, 400 body. Don't rely on
  color alone for emphasis.
- **Respect Dynamic Type / browser zoom to 200%** — no truncation of essential
  text, no fixed-px containers that clip on scale.
- Tabular figures for any clinical data, scores, dates, timers.

---

## 4. Spacing, layout & responsive

- **4 / 8px spacing rhythm.** Section tiers: 16 / 24 / 32 / 48.
- **Breakpoints:** 375 / 768 / 1024 / 1440. Mobile-first; no horizontal scroll.
- **Container:** consistent max width on desktop (e.g. `max-w-6xl`/`7xl`).
- **Touch targets ≥ 44×44px** with ≥ 8px spacing; expand hit area for small icons.
- Reserve space for async content (avoid layout shift / CLS < 0.1).
- `min-h-dvh` over `100vh` on mobile.

---

## 5. Interaction & focus

- **Visible focus on everything.** A global `:focus-visible` outline using
  `ring` is in `index.css`. Never `outline:none` without an equal replacement.
- **Keyboard-complete.** Every action reachable and operable by keyboard; tab
  order matches visual order; no keyboard traps. Modals trap focus _while open_
  and restore it on close; `Esc` closes.
- **Hover is an enhancement, not a requirement.** Primary affordances work on tap/click.
- **State clarity.** hover / pressed / focused / disabled must be visually
  distinct in _both_ themes. Disabled = reduced emphasis + non-interactive
  (`disabled` attr), never a dead-looking-but-clickable control.
- `cursor-pointer` on all clickable elements.

---

## 6. Motion

- **Durations 150–300ms** micro, ≤400ms complex. Avoid >500ms.
- Animate **`transform` / `opacity` only** (no width/height/top/left).
- **`prefers-reduced-motion` is already honored globally** in `index.css` — keep
  any new animation inside that contract (no essential meaning conveyed by motion alone).
- 1–2 animated elements per view max. Motion must express cause→effect, never decorate.

---

## 7. Forms & feedback

- **Visible label per field** (not placeholder-only). Mark required fields.
- **Inline validation on blur**, not per-keystroke. Error message states _cause +
  fix_, placed **below the field**, and announced via `role="alert"` / `aria-live`.
- After a failed submit, **move focus to the first invalid field**; for multiple
  errors show a summary with anchor links.
- Loading → success/error state on submit; disable button + spinner during async.
- **Auto-save / draft** long forms (journals, assessments) — never lose input.
- **Confirm destructive actions; offer undo.** Destructive uses `destructive`
  color, visually separated from the primary action.
- Use semantic input types (`email`, `tel`, `number`) for the right mobile keyboard.
- Toasts: `aria-live="polite"`, don't steal focus, auto-dismiss 3–5s.

---

## 8. Navigation

- Consistent placement across pages; current location visually highlighted.
- Separate primary nav from secondary; don't mix tab + sidebar + bottom nav at
  one level. Adaptive: sidebar ≥1024px, compact nav on small screens.
- Predictable back behavior; preserve scroll/filter/input state.
- **Crisis path** (`GetHelpNow` / `CrisisResources` / `SafetyPage`) reachable from
  deep pages — never hidden behind multiple steps.
- Destructive/sensitive actions (logout, delete account) spatially separated from
  normal nav.

---

## 9. Charts & clinical data

- Match chart to data (trend→line, comparison→bar, proportion→bar over pie >5 cats).
- **Never color-only:** add labels/patterns/icons; avoid red/green-only pairs
  (colorblind). Data vs background ≥3:1, data text ≥4.5:1.
- Provide a **table alternative** + text summary / `aria-label` of the key insight.
- Legends visible & near the chart; tooltips keyboard-reachable (not hover-only).
- Empty / loading / error states explicit (skeleton, "No data yet", retry) —
  never a bare axis frame. Respect reduced-motion for entrance.
- Locale-aware number/date formatting; tabular figures.

---

## 10. Usage examples (Tailwind v4)

```tsx
// Primary action — contrast-safe in both themes
<button className="bg-action text-on-action hover:opacity-90 rounded-lg
                   px-4 py-2.5 min-h-11 cursor-pointer transition
                   focus-visible:outline-2 focus-visible:outline-ring">
  Book session
</button>

// Card on canvas
<section className="bg-surface text-foreground border border-border rounded-xl p-6">
  <h2 className="text-foreground font-semibold">Your mood this week</h2>
  <p className="text-muted-foreground">Logged 5 of 7 days.</p>
</section>

// Input (uses the stronger interactive border)
<input className="bg-surface text-foreground border border-border-strong
                  rounded-md px-3 min-h-11 placeholder:text-muted-foreground
                  focus-visible:outline-2 focus-visible:outline-ring" />

// Destructive — confirm + undo in the handler, not just color
<button className="bg-destructive text-on-destructive rounded-lg px-4 py-2.5 min-h-11">
  Delete entry
</button>

// Warning chip — DARK text on amber (never white)
<span className="bg-warning text-on-warning rounded-full px-2.5 py-0.5 text-sm">
  Unsaved changes
</span>
```

---

## 11. Pre-delivery checklist (App + Web)

**Visual**

- [ ] No emojis as icons — SVG only (Lucide/Heroicons), one icon family/stroke.
- [ ] No hardcoded hex — semantic tokens only.
- [ ] Pressed states don't shift layout.

**Contrast**

- [ ] Body text ≥4.5:1 (target AAA 7:1) in light **and** dark.
- [ ] Interactive controls / borders / focus ring ≥3:1.
- [ ] No banned combos (white-on-teal-600, white-on-amber, gray-on-gray).

**Interaction & keyboard**

- [ ] Visible focus on every interactive element; logical tab order; no traps.
- [ ] Modals trap+restore focus, close on Esc.
- [ ] Touch targets ≥44×44px.

**Forms**

- [ ] Visible labels, inline-on-blur validation, error states cause+fix below field.
- [ ] `aria-live`/`role="alert"` errors; focus moves to first invalid field.
- [ ] Drafts auto-saved; destructive confirmed + undoable.

**Motion & responsive**

- [ ] `prefers-reduced-motion` respected (global rule intact).
- [ ] Verified at 375 / 768 / 1024 / 1440 and 200% zoom; no horizontal scroll.
- [ ] Dynamic Type / large text doesn't clip essential content.

**Clinical / safety**

- [ ] Crisis affordances reachable from deep pages.
- [ ] Color never the sole carrier of meaning (clinical status, scores, alerts).
- [ ] Clinician sign-off on any threshold/score color mapping (see IMPLEMENTATION_PLAN).

---

## 12. Regenerating / extending

This system was bootstrapped with the `ui-ux-pro-max` skill, then **hardened for
clinical accessibility** (the skill's default cyan/emerald + Lora/Raleway and its
neumorphism suggestion were rejected — neumorphism is flagged low-contrast and
fails our floor). To explore options for a new surface:

```bash
python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py \
  "telehealth mental health accessible WCAG dark mode" --design-system -p "izone"

# Deep-dive a dimension, then re-verify any new color pair before adopting:
python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py \
  "accessibility contrast focus keyboard" --domain ux
```

**Any new color must be contrast-verified against this doc's floor before use.**
