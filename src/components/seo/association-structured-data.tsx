import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { getSiteOrigin } from "@/lib/auth/return-path";

const associationName = "Ranchi District Taekwondo Association";

function safePublicUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function AssociationStructuredData() {
  const previewOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;
  const origin = getSiteOrigin() ?? previewOrigin;
  if (!origin) return null;

  const { profile } = await getPublicSiteProfile();
  const name = profile?.associationName ?? associationName;
  const phoneNumbers = profile?.phoneNumbers ?? [];
  const email = profile?.email ?? null;
  const socialLinks = [
    profile?.socialLinks.facebook,
    profile?.socialLinks.instagram,
    profile?.socialLinks.youtube,
  ].map(safePublicUrl).filter((url): url is string => Boolean(url));
  const address = profile?.address ? {
    "@type": "PostalAddress",
    streetAddress: profile.address,
    addressCountry: "IN",
  } : undefined;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsOrganization",
        "@id": `${origin}/#organization`,
        name,
        url: origin,
        description: "Official public information about taekwondo clubs, events and achievements in Ranchi, Jharkhand.",
        sport: "Taekwondo",
        areaServed: "Ranchi, Jharkhand, India",
        logo: `${origin}/images/rdta-association-logo.jpg`,
        image: `${origin}/images/rdta/archive/02-team-ceremony.webp`,
        ...(socialLinks.length ? { sameAs: socialLinks } : {}),
        ...(address ? { address } : {}),
        ...(email ? { email } : {}),
        ...(phoneNumbers.length ? { telephone: phoneNumbers } : {}),
        ...(email || phoneNumbers.length ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "Association enquiries",
            ...(email ? { email } : {}),
            ...(phoneNumbers.length ? { telephone: phoneNumbers } : {}),
            areaServed: "IN",
            availableLanguage: ["English", "Hindi"],
          },
        } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name,
        url: origin,
        inLanguage: "en-IN",
        publisher: { "@id": `${origin}/#organization` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
    />
  );
}
