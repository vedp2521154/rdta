# Visual design system

RDTA uses one consistent, light institutional design across public pages, sign-in screens and staff tools. The visual style takes cues from Indian public information portals, with navy and blue as the main identity colors and restrained saffron and green accents. It presents RDTA as a sports association and does not imply that the site is a government service.

## Palette and components

Use the semantic CSS custom properties in `src/app/globals.css` instead of hard-coding colors in components:

| Token | Use |
|---|---|
| `--page-background` | Application/page canvas |
| `--surface`, `--surface-elevated` | Cards, header/footer, dialogs and raised areas |
| `--text-main`, `--text-muted`, `--text-placeholder` | Body/headings, supporting text and input hints |
| `--border` | Dividers, controls and card edges |
| `--input-background` | Text fields and select controls |
| `--control-primary`, `--control-primary-text` | Primary action backgrounds and text |
| `--link`, `--link-hover` | Text links |
| `--control-danger` | Destructive actions |
| `--control-accent`, `--control-accent-text` | Secondary identity and status accent |
| `--control-hover`, `--control-active`, `--control-disabled`, `--control-disabled-text` | Interaction states |
| `--focus-ring` | Visible keyboard focus |
| `--status-success`, `--status-warning`, `--status-error` | Feedback and validation state |

Shared spacing (`--space-*`, `--space-page`), widths (`--content-width`, `--reading-width`), radii (`--radius-card`, `--radius-control`) and system sans-serif typography keep the interface consistent. The fallback font stack uses Segoe UI and platform fonts, with no downloaded font files or separate font license. Preserve reduced-motion behavior, readable contrast, keyboard focus and reflow at 320px, 360px and desktop widths. Use a currently published RDTA gallery photo for the homepage feature when one is available; retain the local illustration as the fallback. Do not invert logos or photographs.

The site has no appearance selector, theme persistence cookie, or system-driven dark mode. Keep the same fixed palette on public, authentication, visitor and staff routes.

See [AGENCY_READINESS.md](AGENCY_READINESS.md) for accessibility review status and outstanding manual viewport, keyboard, screen-reader and zoom checks.
