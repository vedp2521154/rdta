# RDTA website readiness

**Status:** Convex content backend and Clerk auth migration are deployed to development. Local Clerk sign-in and the existing admin role are verified; production is not configured. This is not a production launch, legal opinion, security certification or STQC/GIGW compliance result. Last updated 29 November 2026.

## Completed in the current cutover

- Website runtime reads and writes through Convex. Public content, admin editorial workflows, staff authorization and Gallery storage/review no longer require Supabase.
- 754 database documents and 48 stored files (4,393,854 bytes) were copied to the existing Convex development deployment. All file SHA-256 values and sizes matched. Details: [migration record](CONVEX_MIGRATION.md).
- Clerk sign-in is implemented and synced to development. Convex keeps and enforces staff roles. New accounts remain unassigned; only an active admin can grant roles. Public information requires no sign-in.
- Private Gallery originals remain private; public image variants require approved publication state.
- Site indexing remains opt-in and off by default.

## Launch readiness checklist

| Area | Current status | Remaining action |
|---|---|---|
| Convex data | All exported records/files are in the development deployment. Many legacy records remain verbatim in `sourceRows`; the app currently reads/writes Convex, but the data model is not fully normalized. | Validate public and admin content against the source snapshot; plan a native-table migration if desired. |
| Staff access | Clerk UI and Convex role mapping are synced to development; the issuer and integration are configured, local Clerk keys work, and the existing admin role is linked. | Add a backup admin, map remaining staff roles and verify inactive/editor/admin access. |
| Authentication migration | Supabase and old Convex Auth passwords, passkeys, sessions and MFA factors were not transferable. Clerk MFA is free in development but requires a paid plan for production, per Clerk's current docs. | Every staff member needs a new Clerk account. Because a free production path was requested, decide on an auth provider/plan that satisfies the association's MFA requirement before production. |
| Production deployment | Only the development Convex issuer is configured; no production Clerk or Convex auth cutover has been made. | Choose an association-owned production domain and Clerk instance, set the matching issuer, then migrate admins with separate production credentials. |
| Data resilience | Import and file checksums were verified; a backup/restore drill is not recorded. | Configure exports/backups and test restoration in an isolated Convex deployment before launch. |
| Public content and privacy | Existing public content and its earlier approval history were copied. The technical backend and staff sign-in provider changed during this cutover. | RDTA should review the live privacy wording, association details, club hours, achievements, events and public media before production publication. |
| Gallery rights and privacy | Social-photo reuse permission and guardian consent for identifiable minors were confirmed by the user. Imported originals remain private; only approved derivatives are public. | Recheck every item and its caption/attribution on the production deployment; remove any item RDTA does not want public. |
| Accessibility | Existing semantic structure, labels, skip links and responsive behavior remain in the app. | Repeat keyboard, screen-reader, zoom/reflow, contrast and reduced-motion review against the deployed development site and on mobile devices. |
| Security | Convex mutations check authenticated identity, staff role, active status and capability. | Review function exposure and indexes, test unassigned/editor/admin/inactive accounts, exercise abuse limits and arrange independent security review. |
| Operations | Local app and Convex development deployment are configured. | Select the association-controlled HTTPS domain/hosting owner; configure monitoring, incident response, backups and rollback plan. |
| Search and claims | Indexing is off by default. | Enable only after RDTA approves content/domain. Do not claim government ownership, GIGW or STQC certification without formal authorization/evaluation. |

## Handover order

1. RDTA names its content owner, primary admin, backup admin and technical maintainer, and decides who owns the repository, domain, hosting and Convex organization.
2. Review public information, privacy wording, class schedules, achievements, event records and Gallery approvals.
3. Configure production Clerk, Convex and the chosen HTTPS domain; verify primary and backup admin access.
4. Configure backup/export and monitoring; run a restore drill and test public/private media plus all role capabilities.
5. Complete accessibility and security review, record fixes, then obtain association sign-off before launch and indexing.

GIGW 3.0 is guidance for government-owned sites and applications. RDTA should not use government emblems/domains or claim government status or certification without the relevant authority and formal evaluation. References: [GIGW scope](https://guidelines.india.gov.in/scope-and-objective/), [STQC website quality certification](https://www.stqc.gov.in/website-quality-certification-0), [WCAG 2.2](https://www.w3.org/TR/wcag/), [OWASP ASVS](https://asvs.owasp.org/).
