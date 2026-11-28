# RDTA website agency-readiness audit

**Status:** engineering readiness work in progress; this is not a legal opinion,
government authorization, security certification, or STQC compliance result.

RDTA is being treated as an association website that should meet a high public
service quality bar. GIGW 3.0 is guidance for government-owned websites and
applications. Do not describe RDTA as a government portal, use a government
emblem/domain, or claim GIGW/STQC certification without the relevant authority
and formal evaluation.

## Code work completed in this pass

- Public search indexing is disabled by default and can be enabled only in a
  production deployment with `SITE_INDEXING_ENABLED=true`. `robots.txt` and the
  sitemap follow the same gate. Set the variable only after content and launch
  approval; redeploy after changing it.
- Added baseline browser response headers: MIME sniffing protection, framing
  denial, referrer suppression, and disabled unused camera/microphone/location
  permissions. A Content Security Policy and HSTS are intentionally not claimed
  as verified: CSP must be tested against Next.js, Supabase and optional
  analytics; HSTS belongs on the confirmed HTTPS production host.
- Staff identity and access lookups are memoized within a React server render,
  and the verified identity is passed into its access lookup. This removes
  duplicate render-time checks while retaining `getClaims`, `getUser`, AAL2,
  the staff-access RPC and capability checks. React memoization does not cache
  Server Action authorization.
- The public-data caching behavior and its invalidation/freshness limits are
  documented in [PERFORMANCE.md](PERFORMANCE.md).

## Readiness checklist

| Area | Current evidence | Status / next action |
|---|---|---|
| Public site foundation | On 28 November, the production build, 51 HTTP route checks, lint, type checking, 50 unit tests and public content audit passed on the local preview. The checks covered public pages, unauthenticated staff redirects, media visibility and indexing defaults. The Gallery and both newly added archive photos returned HTTP 200. On 27 November, all 26 published detail pages in the refreshed content archive loaded from the local website; the removed duplicate achievement returned a streamed not-found response. The missing-page check distinguishes the Next.js streamed 404 signal from fallback text that can appear on valid detail pages. | Repeat the checks on the association’s production host after configuration. |
| Official ownership | Project documents state that production ownership, domain, hosting budget, content owner, backup admin, recovery contact and maintainer still need decisions. | **Association action:** name the people and make hosting, DNS, email and database accounts association-controlled. |
| Official identity and claims | On 8 November, association name, contact details, social links and directions were published from owner-supplied sources. On 27 November, site-settings version 3 replaced the unverified Facebook vanity URL with the user-supplied page ID; the public homepage and footer showed the new link. | Compare the full live profile with approved sources. Confirm the legal or working name, affiliation wording, domain and ownership at handover. |
| Public content | On 27 November, the development website showed three active club profiles, fifteen achievements and eight completed events. The Press Club profile gives RDTA's general enquiry email and leaves class times unconfirmed. It includes the November 2022 inter-school closing ceremony, May 2024 championship at Kairali School Junior Wing, 2025 B. K. Birla overall title and 2026 Srinagar team result. The About page references RDTA instruction at Vidya Mandir Public School. | Confirm current Press Club class times, public access to the school programme and upcoming event dates with RDTA. The 2025 runner-up standings have one reviewed source. |
| Public media | The homepage uses a labeled equipment illustration and the site shows its name until RDTA approves a logo. On 28 November, eleven approved RDTA social photos were uploaded, processed and published through the admin Gallery. The old static Gallery entries and public image files were removed. All eleven public medium variants returned HTTP 200; a separate trial asset was published, withdrawn and then returned HTTP 404. Private source and permission notes were recorded for each publication. | Obtain original high-resolution files where possible and confirm crest usage rights. Configure the separate server-only media key on the release host and repeat upload, preview, publication and withdrawal checks there. |
| Staff authentication | The linked development project has one active administrator. The authenticated browser successfully used admin-only publication after the user reported completing password recovery. The current development runtime lacks the dedicated invitation key. | Configure the invitation key and verified email delivery. Follow the [administrator transfer sequence](AUTH_SETUP.md#transfer-the-existing-rdta-administrator-role), then verify invitation, MFA, recovery and deactivation on the handover domain. |
| Database and access control | On 27 November, all 27 migration versions matched the linked development database. The linked staff suite passed 41 rollback-only assertions. A disposable PostgreSQL replay of all migrations and the then-current seed passed all seven pgTAP suites (304 assertions) with simulated Auth and Storage. The seed's site-settings fixture was subsequently changed to synthetic contact values and its JSON parsed, but the full replay has not been repeated. The public reads and anonymous denial probes passed. | Rerun the disposable replay with the current seed. Verify the role matrix with real accounts on the release environment. Verify backups and exercise a restore in an isolated project. |
| Privacy and personal information | The Privacy page now has published association wording and a public correction/privacy email. It distinguishes known site behavior from unconfirmed email delivery, account settings and retention periods. Visitor sign-up, anonymous sign-in and email confirmation were shown enabled in the development Auth settings. | **Production blocker:** confirm account/anonymous-access need and RLS boundaries, email provider behavior, purposes, retention, rights/correction/deletion workflow, vendor processing, privacy contact ownership and any minor/guardian consent rules. Do not publish guessed legal terms. |
| Accessibility | Shared semantic page components, skip links, labels and responsive layouts are present. A browser check at a 320 px viewport verified keyboard navigation to Events, Notices and Kanke Road Club without page-width overflow. The mobile menu exposes Events and Notices as direct links. The desktop disclosure opened by keyboard. After strengthening the form borders, rendered club search, staff sign-in and theme controls measured at least 3.78:1 in Light mode and 4.61:1 in Dark mode against adjacent colors. | Complete screen-reader review, zoom/reflow, remaining contrast checks, reduced motion and manual WCAG testing before claiming conformance. Use WCAG 2.2 AA as the engineering target and check the applicable GIGW 3.0 matrix with the owner. |
| Security | Server actions check staff capabilities; Supabase secrets are server-only by convention; baseline response headers are configured. The last advisor review (8 November) reported 50 authenticated-callable `SECURITY DEFINER` functions and leaked-password protection disabled; those results are historical. On 27 November, `npm audit` reported zero vulnerabilities and type checking passed in this handover worktree. The live database check passed public reads and anonymous denial probes; its own report explicitly leaves authenticated role coverage unverified. A separate linked staff suite passed 41 rollback-only assertions. | On the association-controlled release environment, run real-account non-staff/AAL1/editor/admin/inactive-session checks, enable leaked-password protection, review indexes, test RLS/IDOR and abuse limits, add/validate CSP, and arrange an independent assessment. |
| Reliability and operations | Public reads have bounded caches; successful application publication actions invalidate the shared cache. | **Not operationally proven:** configure uptime/error monitoring, backups, restore drills, migration/release rollback, incident response, log ownership and a named on-call contact. Record measured production performance instead of promising zero delay. |
| Search and domain | Local indexing is disabled. A production-build test with simulated Supabase verified the sitemap includes public sections and published details, retains available entries during a collection failure, and omits private routes. Missing detail pages emit `noindex`. | Keep indexing off until RDTA approves the launch. Choose an association-controlled HTTPS domain, then verify the canonical URLs and sitemap on that domain. |
| Formal government certification | GIGW scope and STQC evaluation are external standards/processes. | **Not completed:** only the authorized site owner can decide applicability and apply; STQC lists independent accessibility/security prerequisites. Do not claim certification until formally granted. |

## Suggested completion order

1. RDTA names the content owner, primary administrator, backup/recovery contact,
   technical maintainer, and official account owners.
2. The association approves the verified identity, address, affiliation wording,
   privacy/correction contact, privacy notice, public content and image/results
   permissions.
3. Choose the database handover path and compare the published content on the target. Follow the [Supabase handover procedure](SUPABASE_CONNECTION.md#hand-over-the-published-database). On the association-controlled project, verify migration history,
   public/private access boundaries, admin invitation/MFA/recovery and publish /
   unpublish behavior. Do not reset a linked database.
4. Complete manual accessibility testing and independent security testing;
   remediate findings and retain reports.
5. Configure the confirmed HTTPS domain, sender, monitoring and backup/restore
   procedures; test on a production-like deployment with real devices/networks.
6. Obtain owner sign-off and any required GIGW/STQC evaluation before making an
   official compliance claim. Only then enable `SITE_INDEXING_ENABLED=true`.

## Standards and official references

- [GIGW 3.0 scope and objectives](https://guidelines.india.gov.in/scope-and-objective/)
- [STQC Website Quality Certification](https://www.stqc.gov.in/website-quality-certification-0)
- [W3C WCAG 2.2](https://www.w3.org/TR/wcag/)
- [OWASP ASVS 5.0.0](https://asvs.owasp.org/)
- [MeitY Digital Personal Data Protection Rules 2025](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025)
- [CERT-In Directions (28 April 2022)](https://cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
