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
| Public site foundation | Next.js App Router, strict TypeScript, public routes, staff and visitor route groups, and Supabase access modules exist. On 1 November 2026, lint, typecheck, all 50 unit tests, and the production build passed. The local HTTP smoke suite passed all 32 checks, including public routes, unpublished-detail 404s, private-route redirects, assets, sitemap/robots defaults, and security headers. | Current workspace checks pass. Repeat on the exact release commit and production-like host before launch. |
| Official ownership | Project documents state that production ownership, domain, hosting budget, content owner, backup admin, recovery contact and maintainer still need decisions. | **Association action:** name the people and make hosting, DNS, email and database accounts association-controlled. |
| Official identity and claims | Association name and some contact/social details were supplied. The street address is unconfirmed; affiliation wording and official recognition claims need confirmation. | **Association action:** approve the legal/working name, public address, affiliation wording, privacy contact and publication facts. Do not invent missing values. |
| Public content | The project has empty states and publication workflows; no verified club/result/event/photo evidence was re-established in this audit. | **Association action:** supply approved sources, rights/consent and at least one verified active club before claiming the main find-a-club journey is ready. |
| Staff authentication | Code has invitation-only staff access, capability checks, MFA/AAL2 flow and protected route groups. | Code exists; **not live-verified here:** real administrator invitation acceptance, enrolled MFA, recovery, session revocation, and role changes on the hosted project. |
| Database and access control | The hosted development database was reached with the read-only check. All 16 local migration versions matched the linked project's history. The anonymous public/private-boundary probes passed, and all 7 linked pgTAP suites passed in rollback-only transactions. No published rows were returned. | Database-level checks pass for this development project. This does **not** verify a real invited administrator's login/MFA session, production configuration, backup configuration, or a successful restore. Repeat verification for the chosen production project before launch. |
| Privacy and personal information | The Privacy page explicitly labels its current text preliminary. The product scope includes visitor email sign-in and potentially photos/results involving minors. | **Launch blocker:** association owner and legal/privacy reviewer must approve purposes, notice, contact, retention, rights/correction/deletion workflow, vendor processing and minor/guardian consent rules. Do not publish a guessed legal policy. |
| Accessibility | Shared semantic page components, skip links, labels, focus styling and responsive layouts are present. | **Not certified:** complete keyboard-only and screen-reader review, zoom/reflow, contrast, reduced motion, language review and manual WCAG testing are required. Use WCAG 2.2 AA as the engineering target and check the applicable GIGW 3.0 matrix with the owner. |
| Security | Server actions check staff capabilities; Supabase secrets are server-only by convention; baseline response headers are now configured. | **Not audited:** review against a scoped OWASP ASVS 5.0.0 checklist, test RLS/IDOR and abuse limits, add and validate CSP, scan dependencies and arrange an independent security assessment. Confirm CERT-In applicability and incident contact/log handling with the responsible organization. |
| Reliability and operations | Public reads have bounded caches; successful application publication actions invalidate the shared cache. | **Not operationally proven:** configure uptime/error monitoring, backups, restore drills, migration/release rollback, incident response, log ownership and a named on-call contact. Record measured production performance instead of promising zero delay. |
| Search and domain | Public pages previously used `noindex`; this pass adds an explicit production opt-in, and the site origin is validated for HTTPS. | Keep indexing off until approved. **Association action:** choose and control the public domain; a `.gov.in`/`.nic.in` address is restricted and must not be represented as an RDTA choice absent government allocation. |
| Formal government certification | GIGW scope and STQC evaluation are external standards/processes. | **Not completed:** only the authorized site owner can decide applicability and apply; STQC lists independent accessibility/security prerequisites. Do not claim certification until formally granted. |

## Suggested completion order

1. RDTA names the content owner, primary administrator, backup/recovery contact,
   technical maintainer, and official account owners.
2. The association approves the verified identity, address, affiliation wording,
   privacy/correction contact, privacy notice, public content and image/results
   permissions.
3. On the association-controlled development project, verify migration history,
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
