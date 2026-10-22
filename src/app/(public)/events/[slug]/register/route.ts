import { getPublicEvent } from "@/lib/data/public/activities";
import { registrationIsOpen } from "@/lib/domain/events-notices";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

// Resolve the approved destination afresh. Never trust a client-supplied URL or
// a previously rendered action after an event/deadline/publication change.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getPublicEvent(slug);
  if (result.status === "unavailable") return new Response("Registration availability could not be checked. Please return to the event and retry.", { status: 503, headers });
  if (result.status === "missing") return new Response("Event not found.", { status: 404, headers });
  if (!registrationIsOpen(result.item, result.now) || !result.item.registration_url) {
    return new Response("Registration is closed or unavailable. Return to the event for its current status.", { status: 410, headers });
  }
  return new Response(null, { status: 303, headers: { ...headers, Location: result.item.registration_url } });
}
