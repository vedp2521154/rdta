# Appearance themes

The shared appearance system provides **Light**, **Dark** and **System** across public pages, authentication screens and the staff dashboard. System is the default when no recognized preference exists.

## Behavior

- The explicit `light`/`dark`/`system` preference is saved in the same-site `rdta-theme` cookie for one year. The cookie is not an authentication credential.
- The root layout reads and validates the cookie on the server and renders the matching `data-theme` before the first paint. The client provider starts from that same value, avoiding hydration mismatch and a theme flash.
- `system` uses `prefers-color-scheme`; the CSS updates when the operating system changes. Choosing Light or Dark makes the palette explicit.
- No inline startup script or CSP exception is required. Do not add blanket `unsafe-*` directives for theme support.
- The native select is keyboard operable and labelled “Color theme”. Focus rings and reduced-motion rules are shared.
- The select remains disabled until hydration attaches its client persistence handler. This prevents a very early native selection from being lost before the handler exists; the server-rendered theme remains visible throughout.

## Semantic tokens

Use semantic CSS custom properties rather than hard-coding palette colors in components:

| Token | Use |
|---|---|
| `--page-background` | Application/page canvas |
| `--surface`, `--surface-elevated` | Cards, header/footer, dialogs and raised areas |
| `--text-main`, `--text-muted`, `--text-placeholder` | Body/headings, supporting text and input hints |
| `--border` | Dividers, controls and card edges |
| `--input-background` | Text fields and select controls |
| `--control-primary`, `--control-primary-text` | Primary action backgrounds and text |
| `--link`, `--link-hover` | Text links, with a readable brighter red in dark mode |
| `--control-danger` | Destructive button background; distinct from error-message text |
| `--control-accent`, `--control-accent-text` | Secondary identity/status accent |
| `--control-hover`, `--control-active`, `--control-disabled`, `--control-disabled-text` | Interaction states |
| `--focus-ring` | Visible keyboard focus |
| `--status-success`, `--status-warning`, `--status-error` | Feedback and validation state |

The provisional identity tokens remain `--rdta-navy`, `--rdta-red`, `--rdta-off-white` and `--rdta-gold`. Semantic tokens map those colors to readable light/dark combinations. They are implementation starting points, not association-approved brand values. Use text and icons in addition to color to communicate a status; preserve focus contrast.

Spacing (`--space-*`, `--space-page`), widths (`--content-width`, `--reading-width`), radii (`--radius-card`, `--radius-control`) and system sans-serif typography are shared foundations. The fallback font stack uses platform fonts with no downloaded font files or separate font license. Keep reduced-motion behavior and check reflow at 320px, 360px and desktop widths. Do not invert logos or photographs.

## Component usage

Future public/admin UI should use these variables or Tailwind semantic utilities backed by them. The shared `ThemeProvider` belongs at the root layout; add the `ThemeSelector` to shared public/auth/staff navigation rather than building route-specific switches. New themes should cover empty/loading/error/disabled/focus states as well as normal content. Verify contrast in both fixed themes and System in both OS modes, plus keyboard selection and persistence after reload/navigation.

See [AGENCY_READINESS.md](AGENCY_READINESS.md) for the latest accessibility review status and outstanding manual viewport, keyboard, screen-reader and zoom checks.
