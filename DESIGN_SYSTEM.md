# SMJV Youth Festival 2026 — UI Design System & Page Guide

> **Positioning:** *"The one calm place to follow your hostel through three loud days."*
> **Core Rule:** Fewer boxes, real photography under a maroon wash, calm layouts, one action per card, and three colours doing all the work.

---

## 1. Colour System

All public-facing pages wrapped in `<NewUiShell>` (`src/styles/new-ui.css`) use CSS custom properties that automatically adapt between **Light Mode** (default browsing) and **Dark Mode** (`html[data-theme="dark"]`).

### Brand & Core Tokens

| Role | Light Value | Dark Value | CSS Variable | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Maroon (Primary)** | `#8E1F27` | `#A82B35` | `--maroon` / `--accent` | Primary CTAs, headings, active tabs/pills, live score cards, photo wash |
| **Maroon Hover / Active** | `#761920` / `#5F1218` | `#C23642` / `#801E26` | `--maroon-hover` / `--maroon-active` | Button hover & pressed states |
| **Cream (Canvas)** | `#F6EEDD` | `#0D0A0B` | `--cream` / `--bg` | Page background canvas; also light text on maroon/night |
| **Gold (Accent)** | `#E2B33C` | `#E8BC4B` | `--gold` | `● LIVE` dot, rank `#1` highlight, `UPCOMING` badge, secondary callouts |
| **Ink (Primary Text)** | `#2A1A1A` | `#F5EFE3` | `--ink` / `--fg` | Headlines, body text, tabular scores |
| **Ink Secondary** | `#4A3936` | `#DED3C3` | `--ink-2` / `--fg-2` | Subtitles, secondary descriptions |
| **Muted / Meta** | `#6F6258` / `#7C6E63` | `#B2A596` / `#96887B` | `--muted` / `--meta` | Captions, timestamps, table headers, labels |
| **Card Surface** | `#FBF6EC` | `#20171A` | `--card` | Standard card backgrounds |
| **Warm / Raised Surface** | `#F3EAD6` / `#FFFFFF` | `#171113` / `#2A1F23` | `--surface-warm` / `--surface-raised` | Nested strips, active inputs, elevated pills |
| **Night** | `#1B0F11` | `#120E0F` | `--night` | Hero/video player dark canvas |
| **Borders / Lines** | `#E8DDC6` | `rgba(245,239,227,0.16)` | `--line` / `--border` | 1px hairline card & row dividers |
| **Success** | `#166534` | `#4ADE80` | `--success` | Verified badges, won status |
| **Danger** | `#B91C1C` | `#F87171` | `--danger` | Errors, live alerts, logout/destructive actions |

### ID Pass & Auth Modal Palette
- **ID Pass (`IdPass.tsx` & `print-pass.ts`)**:
  - Header bar (both themes): `#901C20` with white text.
  - Light mode body: `#FAF4E8` surface, `#1C1513` ink, `#6F625C` labels, `#E3D9CB` borders, `#F3EADB` action footer.
  - Dark mode body: `#1B0E0F` surface, `#FFFFFF` ink, `#9E8B8C` labels, `#362224` borders, `#140A0B` action footer.
- **Auth Modal (`StudentAuthModal.tsx`)**:
  - Left editorial panel: gradient `#6B1419` → `#8B1E24` → `#420A0E` with white copy.
  - Right form panel: `#FAF4E8` background, `#8B1E24` headings & primary buttons, `#E3D9CB` input borders.

---

## 2. Typography

- **Font Family**: `'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (`--font-sans`, `--font-display`).
- **Weights**:
  - `800` (ExtraBold): Page headings, hero titles, tabular match scores.
  - `700` (Bold): Buttons, team names, navigation items, section titles.
  - `400`–`500` (Regular / Medium): Body copy, descriptions, captions.
- **Scale**:
  - **Score**: `28px` (`font-variant-numeric: tabular-nums`)
  - **Title**: `22px` (section) / `17px` (card title)
  - **Body**: `14px` (line-height `1.45`–`1.5`)
  - **Caption**: `12px` (`color: var(--muted)`)
  - **Label / Eyebrow**: `11px` uppercase, `letter-spacing: 0.08em–0.18em`, bold, `var(--maroon)` or `var(--gold)`.

---

## 3. Spacing, Radii & Grid

### Spacing Scale (`pt` / `px`)
- `--space-1`: `4px`
- `--space-2`: `8px`
- `--space-3`: `12px`
- `--space-4`: `16px`
- `--space-5`: `20px`
- `--space-6`: `24px`
- `--space-8`: `32px`
- `--space-12`: `48px`

### Corner Radii
- `--radius-thumb`: `8px` (photo thumbnails, small logo tiles)
- `--radius-button`: `12px` (buttons, input fields, rail icon buttons)
- `--radius-card`: `18px` (content cards, hero panel, scorecards)
- `--radius-chip`: `30px` / `980px` (filter pills, status badges, profile pill)

### Responsive Breakpoints & Grid
- **Mobile (`< 640px`)**: 4-column layout, `20px` (`--space-5`) horizontal padding, bottom tab bar visible.
- **Tablet (`640px–1023px`)**: 8-column layout, `24px` (`--space-6`) padding.
- **Desktop (`>= 1024px`)**: `max-width: 1200px` centered container, 12-column grid, floating vertical left icon rail (`.desktop-left-rail`) replaces the mobile bottom tab bar.

---

## 4. Core Components & Patterns

### Buttons
- **Primary**: Maroon fill (`var(--maroon)`), `#FAF5EB` text, `12px` radius, `min-height: 44px`, bold.
- **Secondary / Outline**: Transparent or `var(--card)` background, `1px solid var(--maroon)` (or `var(--line)`), maroon or ink text, `12px` radius.
- **Disabled**: Neutral sand/muted surface, reduced opacity, non-interactive.

### Tabs & Filter Chips
- **Pill shape** (`border-radius: var(--radius-chip)`).
- Active pill: `var(--maroon)` fill with white text.
- Inactive pill: `var(--card)` fill with `1px solid var(--line)` and `var(--ink)` text.

### Match Status Badges
- **`● LIVE`**: Maroon pill (`var(--maroon)`) with `#E2B33C` gold dot + white uppercase text.
- **`UPCOMING`**: Soft gold tint (`var(--gold-soft)` / `rgba(226, 179, 60, 0.2)`) with dark ink text.
- **`ENDED`**: Neutral muted pill (`var(--surface-warm)` / `var(--line-soft)`).
- **`SCORES ONLY`**: Dashed `1px` border pill when no video stream is available.

### Score Cards & Match Rows
- **Featured Live Card**: Maroon background (`var(--maroon)`), gold `● LIVE · <context>` eyebrow, circular hostel codes (`VAD`, `AHM`), large right-aligned tabular scores (`148/6`), single status line below (`Ahmedabad need 37 runs from 38 balls`).
- **Compact Match Row**: Single horizontal row with time on the left, `Team A v Team B` + `Sport · Venue` in the middle, and status badge / score / `Remind me` on the right, separated by `1px solid var(--line-soft)`.

### Photography & Washes
- Use **at most one hero/feature photograph per screen**.
- Always place a maroon/night scrim (`.hero-photo-wash`) over background photos so white/cream typography maintains high contrast.
- Keep `object-position` tuned for both portrait mobile and landscape desktop crops.

---

## 5. Navigation Architecture

1. **Top Header (`Shell.tsx`)**:
   - **Left**: `☰` Menu button (opens `MoreSheet` with all pages + Light/Dark theme toggle) + Official SMJV Crest (`/assets/inter-smjv-logo.jpg`).
   - **Center**: Clean (no top nav links on desktop).
   - **Right**: Participant Profile Pill (avatar + first name when logged in → opens ID Pass; or `Log in` button → opens `StudentAuthModal`).
2. **Desktop Left Rail (`DesktopLeftRail`, `>= 1024px`)**:
   - Fixed vertical icon-only dock centered on the left (`Home`, `Live scores`, `Fixtures`, `Standings`, `Sports`, `About`).
3. **Mobile Bottom Tabbar (`MobileTabbar`, `< 1024px`)**:
   - 4 tabs: `Home`, `Live`, `Fixtures`, `Table`.

---

## 6. Checklist for Designing Any New Page

1. **Wrap the page in `<NewUiShell>`** so header, left rail, mobile tabbar, footer, auth modal, ID pass, and light/dark tokens load automatically.
2. **Use CSS tokens (`var(--cream)`, `var(--card)`, `var(--maroon)`, `var(--ink)`, `var(--muted)`, `var(--line)`)** instead of hardcoded colors so both Light and Dark themes work out of the box.
3. **Keep cards calm**: max 1 primary action per card, `18px` card radius, `12px` button/input radius, `8px` thumbnail radius.
4. **Use tabular numbers** (`font-variant-numeric: tabular-nums`) for all scores, timers, standings, and fixture times.
5. **Respect `44px` minimum touch targets** for all buttons and links on mobile.
6. **Avoid legacy `fest-yellow` / `fest-orange` / `TournamentNav` / `/logo.jpg`** when building new pages (and migrate existing legacy pages to `NewUiShell` + these tokens).
