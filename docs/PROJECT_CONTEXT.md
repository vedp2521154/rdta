# RDTA project context

Working reference for a future maintainer or Codex session. Last reviewed: 29 November 2026. This file contains no credentials. Verify the live Convex deployment before relying on any status here.

## Project and current state

- Repository: https://github.com/vedp2521154/rdta . Earlier site work was merged to `main` through PR #1. This checkout is `codex/rdta-handover`; check Git status and remotes before making or pushing commits.
- Stack: Next.js 16, React 19, TypeScript, Clerk and Convex. Read this repository's `AGENTS.md` and the relevant installed Next guide in `node_modules/next/dist/docs/` before changing Next.js code. Read Convex auth docs and `convex/schema.ts` before editing Convex functions/schema.
- Local run: `npm ci`, `npm run convex:dev`, then in a second terminal `npm run dev`. Public site: `http://localhost:3000`; staff login: `http://localhost:3000/admin/login`.
- Clerk auth code is wired locally. Selected development app: `app_3MmEwpOFU2ki2Ipp4JnAWunZLdR`; issuer `https://resolved-kodiak-9228.clerk.accounts.dev`. The issuer is set on Convex dev deployment `acoustic-fly-564` in project `rdta-website-dev`.
- `RDTA_CLERK_ADMIN_MIGRATION_CODE` remains in ignored `.env.local`, and `CLERK_ADMIN_MIGRATION_CODE` remains on the development deployment; never print or commit either. The one-time link succeeded and the persistent claim record blocks reuse. Remove the unused code after a backup admin is established.
- Local Clerk development keys and Clerk's Convex integration are configured; the intended admin's active role and dashboard access were verified. Production has not been changed.
- All 754 exported database documents and all 48 storage objects (4,393,854 bytes) were copied to Convex and file SHA-256 checks matched. Current app reads/writes and auth/media runtime use Convex. See `docs/CONVEX_MIGRATION.md`.
- Historical records are stored verbatim in indexed Convex `sourceRows` and `storageCopies`; this is not yet a fully normalized schema. Supabase and Convex Auth credentials/sessions are not portable; all staff need new Clerk accounts while existing Convex roles are preserved and linked. Production domain/deployment, backup/restore and association acceptance remain outstanding.
- Supabase clients, CLI, SQL migrations, old setup guides and the one-time exporter were removed from this repository after the verified import. The original hosted project remains unchanged outside the repository as an optional rollback archive; the website does not connect to it.
- No commit or GitHub push is authorized by the latest request; leave those to the user unless they ask.

## Source of truth within this repository

| Need | Read |
| --- | --- |
| Setup, commands and current backend overview | `README.md`, `.env.example` |
| Convex migration, import counts and current limits | `docs/CONVEX_MIGRATION.md` |
| Clerk setup, administrator migration, roles and handover | `docs/AUTH_SETUP.md` |
| Production ownership and launch review | `docs/AGENCY_READINESS.md` |
| Gallery photo provenance, permissions and related news | `docs/PHOTO_SOURCE_REVIEW.md` |
| Current visual design and fixed light palette | `docs/THEMING.md` |
| Product and original architecture requirements | `docs/PRD_Ranchi_District_Taekwondo_Association.md`, `docs/TECH_ARCHITECTURE_Ranchi_District_Taekwondo_Association.md` (architecture document is historical; its backend details are superseded) |
| Public content snapshot used by audit scripts | `RDTA_PUBLIC_CONTENT.json` |

## Association references

- Official name: Ranchi District Taekwondo Association (RDTA).
- Public email: `rdta2001@gmail.com`; phone: `+91 7870989487`.
- Facebook: https://www.facebook.com/2347475142242492
- Instagram: https://www.instagram.com/rdta_official/?hl=en
- YouTube: https://www.youtube.com/@rdta
- RDTA Maps: https://share.google/tFUXzvCs0hCIpAEnD
- Kanke Road Taekwondo Club Maps: https://share.google/JGLYAdMcexgmG3YR0
- Press Club, Ranchi Maps: https://share.google/j9iEQB0C3ys9vLHuj

The user confirmed permission to reuse official RDTA social photos and guardian consent for identifiable minors. Per-image sources and notes are in `docs/PHOTO_SOURCE_REVIEW.md`. News and Maps links may support facts/directions; third-party photographs still require separate rights. Do not infer missing class times, ownership, credentials or legal claims.

## Resume checklist

1. Check `git status --short` and current branch. Keep `.env.local`, setup codes, export snapshots and tokens private.
2. Before Next edits, read the applicable local Next guide. Before Convex changes, read `convex/schema.ts`, `convex/_generated/ai/guidelines.md` if present, and the Convex expert/reviewer guidance.
3. Run relevant checks: `npm run lint`, `npm run typecheck`, `npm run build`, `npx convex dev --once`, and `npm run content:audit`. Do not run tests unless requested.
4. Before production launch: confirm association ownership, choose the production domain and deployment, resolve the Clerk production MFA plan constraint (or select another free auth path), create separate primary/backup admin accounts, verify sign-in/recovery on desktop and mobile, remove the bootstrap code, verify privacy/content/photo approvals, and test backup/restore plus public/admin Gallery access.
