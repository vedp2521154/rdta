import type { RdtaArchivePhoto } from "@/lib/content/rdta-photo-archive";

export const rdtaHomeHeroPhotos = [
  {
    key: "national-games-blue-red-bout",
    title: "National School Games · Match action",
    category: "Competition",
    photo: {
      src: "/images/rdta/hero/national-games-match-action.webp",
      alt: "Blue and red competitors square off during a taekwondo match at the National School Games in Ranchi.",
    },
  },
  {
    key: "national-games-scoring-kick",
    title: "National School Games · Scoring kick",
    category: "Competition",
    photo: {
      src: "/images/rdta/hero/national-games-scoring-kick.webp",
      alt: "A blue-side competitor lands a kick against a red-side opponent during a taekwondo bout.",
    },
  },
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
