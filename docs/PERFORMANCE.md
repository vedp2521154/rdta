# Public page data caching

Public database reads use a short Next.js server cache so repeat visits do not
wait on the same Supabase query each time. The cached functions are restricted
to published public records and use the anonymous publishable client. Admin,
draft, review, authentication, and member data are not cached by this layer.

## Freshness

- Public profile, directory, event, notice, achievement, and gallery data is
  cached for 15–30 seconds; enabled locality options use 60 seconds.
- Successful publish, unpublish, archive, restore, site-settings publication,
  and locality changes expire the shared public cache immediately.
- Reads with visitor-entered club search text or a free-form achievement
  category are not persisted in the cache.
- Direct edits made outside the application can remain cached until the
  relevant short expiry. Development mode does not provide production cache
  behavior.

This reduces repeat database round trips; it cannot guarantee zero load time.
First visits still depend on the deployed server, Supabase response time, the
visitor's network, and the requested page assets.

## Page response

- Public header and footer render usable defaults immediately. Published site
  settings fill in through separate Suspense boundaries, so a slow profile read
  does not hold the page shell.
- The homepage hero and its navigation links render before public directory,
  activity, achievement, and profile summaries finish loading. Those summaries
  are still requested in parallel and remain restricted to published content.
- Other public pages have a lightweight route loading state while their
  published data is being read. Staff login pages remain independent of
  dashboard data.
- No third-party font request is required. The site uses the installed system
  sans-serif stack, and the homepage gear image is a 38 KB local WebP asset.

The local production preview was measured on 2026-11-01. The first homepage
request in the timing sample returned its initial response in about 53 ms;
subsequent public and sign-in route responses generally arrived in 15–35 ms
on the same machine. These local figures verify the project is
responsive in this environment; they do not predict hosted performance or
Supabase/network latency for visitors.
