import type { RdtaArchivePhoto } from "@/lib/content/rdta-photo-archive";

export const rdtaHomeHeroPhotos = [
  {
    key: "national-games-spinning-kick",
    title: "National School Games · Spinning kick",
    category: "Competition",
    photo: {
      src: "/images/rdta/hero/taekwondo-spinning-kick.webp",
      alt: "A blue-side taekwondo athlete performs a spinning kick toward a red-side opponent during a match.",
    },
  },
  {
    key: "national-games-counter-kick",
    title: "National School Games · Counterattack",
    category: "Competition",
    photo: {
      src: "/images/rdta/hero/taekwondo-counter-kick.webp",
      alt: "A blue-side taekwondo athlete kicks toward a red-side opponent during a match.",
    },
  },
] as const satisfies readonly RdtaArchivePhoto[];
